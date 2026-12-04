"""Sync missing Korean Blablalink characters and portraits into nikke-calc."""

import asyncio
from contextlib import redirect_stdout
import json
from pathlib import Path
import sys
from tempfile import NamedTemporaryFile
import unicodedata

CALCULATOR = Path(__file__).resolve().parent.parent / "nikke-calc"
sys.path.insert(0, str(CALCULATOR / "scraper"))

try:
    import httpx
except ModuleNotFoundError as error:
    raise SystemExit("가져오기 의존성이 없습니다. python -m pip install -r nikke-importer/requirements.txt 를 실행해 주세요.") from error

import cdn_fetch as source
import parse_nikke


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def atomic_write(path, contents):
    with NamedTemporaryFile(dir=path.parent, delete=False) as file:
        temporary = Path(file.name)
        file.write(contents)
    try:
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def write_json(path, data):
    atomic_write(path, json.dumps(data, ensure_ascii=False, indent=2).encode("utf-8"))


def portrait_path(name):
    normalized = unicodedata.normalize("NFC", name).replace("：", "_")
    return source.IMAGE_DIR / f"{source.safe_filename(normalized)}.webp"


async def sync(client, images_only=False):
    raw = read_json(source.JSON_PATH)
    parsed = read_json(parse_nikke.OUT)
    preview = parse_nikke.load_preview()
    existing_ids = {character["id"] for character in raw.values()}
    limit = asyncio.Semaphore(source.CONCURRENCY)
    warnings = []

    async def details(rid):
        async with limit:
            role = await source.fetch_json(client, source.ROLEDATA_PATH.format(rid=rid, locale=source.LOCALE))
        name, character = source.adapt(role)
        if character["id"] != rid or not name.strip():
            raise ValueError(f"잘못된 캐릭터 정보 (ID {rid})")
        return name, character

    id_map = await source.fetch_json(client, source.ID_MAP_PATH)
    candidates = sorted({row["resource_id"] for row in id_map} - existing_ids)
    if not id_map:
        raise ValueError("Blablalink 캐릭터 목록이 비어 있습니다.")
    results = await asyncio.gather(*(details(rid) for rid in candidates), return_exceptions=True)
    occupied = {**preview, **parsed, **raw}
    new = {}
    portrait_targets = dict(raw)
    for rid, result in zip(candidates, results):
        if isinstance(result, Exception):
            warnings.append(f"캐릭터 상세 ID {rid}: {result}")
            continue
        name, character = result
        if name in occupied and name not in preview:
            name = source._alias_name(name, character, occupied)
        if name in new or name in raw or (name in parsed and name not in preview):
            warnings.append(f"캐릭터 이름 충돌: {name} (ID {rid})")
            continue
        occupied[name] = character
        portrait_targets[name] = character
        if not images_only and name in preview:
            warnings.append(f"프리뷰 검토 필요: {name} (ID {rid})")
        elif not images_only:
            new[name] = character

    # Recover parsed entries if a prior run stopped after writing the raw data.
    refresh = set(new) | {name for name in raw if name not in parsed}
    if refresh and not images_only:
        if new:
            favorites = await source.fetch_favorites(client)
            for character in new.values():
                if favorite := favorites.get(character["id"]):
                    character["애장품"] = favorite
        merged = {**raw, **new}
        with NamedTemporaryFile(dir=parse_nikke.OUT.parent, delete=False) as file:
            staging = Path(file.name)
        original_output = parse_nikke.OUT
        try:
            parse_nikke.OUT = staging
            parse_nikke.run(merged)
            generated = read_json(staging)
            for name in sorted(refresh):
                parsed[name] = generated[name]
            if new:
                write_json(source.JSON_PATH, merged)
            write_json(original_output, parsed)
        finally:
            parse_nikke.OUT = original_output
            staging.unlink(missing_ok=True)

    source.IMAGE_DIR.mkdir(exist_ok=True)

    async def portrait(name, character):
        path = portrait_path(name)
        async with limit:
            if path.exists():
                return False
            url = source.cdn_path.url(source.PORTRAIT_PATH.format(rid=character["id"]))
            response = await client.get(url)
            response.raise_for_status()
            image = response.content
            if len(image) < 12 or image[:4] != b"RIFF" or image[8:12] != b"WEBP":
                raise ValueError("WebP 응답이 아닙니다.")
            if path.exists():
                return False
            atomic_write(path, image)
            return True

    saved = 0
    images = await asyncio.gather(
        *(portrait(name, character) for name, character in portrait_targets.items()),
        return_exceptions=True,
    )
    for name, result in zip(portrait_targets, images):
        if isinstance(result, Exception):
            warnings.append(f"이미지 {name}: {result}")
        elif result:
            saved += 1
    return {"characters": len(new), "images": saved, "warnings": warnings}


async def run(images_only):
    async with httpx.AsyncClient(timeout=15) as client:
        return await sync(client, images_only=images_only)


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--images-only", action="store_true", help="캐릭터 JSON은 그대로 두고 초상화만 저장")
    arguments = parser.parse_args()
    with redirect_stdout(sys.stderr):
        result = asyncio.run(run(arguments.images_only))
    print(json.dumps(result))
