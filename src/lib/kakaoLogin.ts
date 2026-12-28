const STATE_KEY = "moagwa.kakaoState";

/** 로그인 요청과 복귀를 잇는 일회용 값. 카카오톡 앱을 거치면 새 탭으로 돌아올 수 있어 탭 사이에 공유되는 localStorage 사용 */
export function createKakaoState(): string {
  const state = crypto.randomUUID();
  localStorage.setItem(STATE_KEY, state);
  return state;
}

/** 이 브라우저에서 시작한 로그인인지 확인. 값은 한 번만 쓰고 지움 */
export function consumeKakaoState(returned: string | null): boolean {
  const saved = localStorage.getItem(STATE_KEY);
  localStorage.removeItem(STATE_KEY);
  return !!saved && saved === returned;
}
