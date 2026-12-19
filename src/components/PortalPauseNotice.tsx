/**
 * 신규 트리니티 연동 일시 중단 안내.
 * 가톨릭대 uCUPS 통합ID 이용약관 제20조 제2항(통합ID·비밀번호 제3자 이용 금지) 확인 전까지 노출.
 */
export default function PortalPauseNotice() {
  return (
    <div className="portal-pause-notice" role="note" aria-label="신규 트리니티 연동 일시 중단 안내">
      <strong>신규 트리니티 연동을 일시 중단했어요</strong>
      <p>
        가톨릭대 uCUPS 통합ID 이용약관 제20조 제2항은 통합ID와 비밀번호를 제3자에게 이용하게 하는 행위를 금지하고
        있습니다. 학교 측의 공식 확인이 끝날 때까지 신규 트리니티 연동을 일시 중단합니다.
      </p>
      <p>
        이미 연동하신 경우에는 언제든 연동을 해제하실 수 있어요. 연동을 해제하시면 저장된 아이디와 비밀번호, 성적이
        즉시 삭제됩니다.
      </p>
    </div>
  );
}
