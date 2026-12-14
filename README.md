# assist.gaonnarae.com — 가온자리 진료 보조 툴

가온자리 모임 한의사용 웹 도구. https://assist.gaonnarae.com

- 합방기: 가온자리 표준 합방기 정본 551방(중복 약재 MAX 규칙) + 내 상용방(브라우저 저장) + 추천 처방
- 조제지 인쇄: 합방 결과에서 `🖨️ 인쇄` → A4 세로 1장(본초명 세로쓰기 1줄 표, 환자명·지점·메모 선택 입력)
- 탕전실: 합방기 하단 `🏥 가온자리 본원 탕전실 열기` → 가온자리 본원 공동탕전실 http://jkmed.co.kr/tang/intro.php
- 동씨침: 증상 처방 94방 · 동씨기혈 207혈
- 증상 설명: 질환 인포메이션 479쪽 (12분류 263항목)
- 자가 체크: 26종 자가진단표 240문항
- 상용방 가져오기 링크: `https://assist.gaonnarae.com/#rx=<base64url>` 를 열면 그 목록이 그 기기의 「내 상용방」에 저장됩니다(서버 전송 없음·여러 번 열어도 같은 값). 정본에 없는 개인 처방을 기기마다 손으로 넣지 않고 옮길 때 씁니다.
  - 담는 형식: `[{"id":"…","name":"…","aliases":[],"expr":"정본 처방 이름을 공백으로 이은 식"}]` (또는 `"herbs":"석고 24, 지모 12"`)
  - 링크 만들기: `python3 -c "import json,base64;b=[{'id':'me-x','name':'이름','aliases':[],'expr':'시모 당작 포방기2'}];print(base64.urlsafe_b64encode(json.dumps(b,ensure_ascii=False,separators=(',',':')).encode()).decode().rstrip('='))"

정적 파일만으로 동작합니다(GitHub Pages). 서버·계정·수집 없음.
내 상용방·추천 처방은 각 사용자의 브라우저 localStorage에만 저장됩니다.
