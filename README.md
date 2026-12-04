# nikke-builder

`승리의 여신: 니케` 스쿼드 구성을 연습하기 위한 React(Vite) 프로젝트입니다.

## 주요 기능

- 니케 풀 관리
  - 니케명, 등급, 기업, 병과, 버스트, 코드, 무기, 이미지 URL, 스쿼드 역할 메모 입력
  - 1스킬, 2스킬, 버스트 스킬 정보 입력
  - 등록된 니케 정보 수정/삭제
  - 등록된 니케 검색
- 스쿼드 구성
  - 보유 니케 중 최대 5명을 선택해 현재 스쿼드 구성
  - 니케 이미지를 스쿼드 슬롯으로 드래그앤드롭해 편성
  - 선택된 니케를 슬롯별로 확인하고 개별 제거 또는 전체 비우기
- 스킬 툴팁
  - 니케 이미지에 마우스를 올리면 1스킬, 2스킬, 버스트 스킬 정보 표시
- 구성 분석
  - 버스트 I/II/III 분포 표시
  - 화력형/방어형/지원형 병과 분포 표시
  - 5인 편성, 버스트 순환, 기본 역할 밸런스 체크
- 후보 검색/필터
  - 이름, 기업, 병과, 코드, 무기, 스킬 검색
  - 버스트 단계별 필터링


## 오류 해결 팁

`src/App.jsx`에서 `Unexpected token` 오류가 발생하면 로컬 파일이 이전 버전이거나 일부 줄이 누락된 상태일 수 있습니다. 최신 코드를 받은 뒤 의존성을 다시 설치하고 개발 서버를 재시작하세요.

```bash
git pull
rmdir /s /q node_modules
npm install
npm run dev
```

이미 개발 서버가 켜져 있었다면 `Ctrl + C`로 완전히 종료한 뒤 다시 실행하세요. Vite가 이전 변환 캐시를 들고 있으면 `node_modules/.vite` 폴더를 삭제한 뒤 재실행해도 됩니다.

## 시작하기

```bash
npm install
npm run dev
```

## 대미지 계산기 연동

`nikke-calc/`의 계산기를 사용합니다. Python 3.13 이상과 계산기 데이터가 필요하며, 추가 Python 패키지는 필요하지 않습니다.
일반 `git clone`으로 받은 경우 `git submodule update --init nikke-calc`로 계산기와 데이터를 내려받으세요.
Windows에서는 사용자 기본 경로의 Python313을 우선 사용합니다. 다른 위치에 설치했다면 PowerShell에서 실행 파일을 지정하세요.

```powershell
$env:PYTHON_EXECUTABLE = 'C:\path\to\python.exe'
npm run dev:all
```

기존 API 서버가 실행 중이면 종료한 뒤 다시 실행하세요. 솔로/유니온 레이드 스쿼드에 5명을 편성하고
‘대미지 시뮬레이션’을 펼쳐 10~180초 전투를 계산합니다. 기본 육성 스펙과 기본 적을 사용하는 기대값 계산이며,
개인 계정 육성이나 아레나 PvP 결과는 반영하지 않습니다. 적용 스펙과 계산기 경고는 결과에 함께 표시됩니다.

연동 검증: `node --test tests/simulation.test.js`

## Blablalink 누락 니케 가져오기

`nikke-importer/`의 가져오기 스크립트는 이 프로젝트와 함께 내려받을 수 있습니다.
Windows에서는 가져오기 전용 가상 환경을 만들고 의존성을 설치합니다.

```powershell
python -m venv nikke-importer/.venv
.\nikke-importer\.venv\Scripts\python.exe -m pip install -r nikke-importer/requirements.txt
npm run dev:all
```

**니케 스쿼드 구성** 화면에서 **Blablalink에서 누락 니케 가져오기**를 누르면
공개 캐릭터 목록과 기존 계산기 데이터를 ID로 비교합니다. 새 캐릭터의 한국어 상세 정보를
계산기 데이터에 추가하고, 빠진 초상화를 `nikke-calc/image/<캐릭터명>.webp`에 저장합니다.
스쿼드 DB에는 아직 등록되지 않은 캐릭터만 추가합니다. 기존 초상화와 등록 정보는 보존합니다.

이미지만 채우려면 프로젝트 루트에서 아래 명령을 실행하세요.

```powershell
.\nikke-importer\.venv\Scripts\python.exe nikke-importer/sync.py --images-only
```

## 프런트엔드 빌드

```bash
npm run build
```
