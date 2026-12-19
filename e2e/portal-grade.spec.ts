import { test, expect, type Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

/**
 * 내 정보 > 성적 알림 — 모바일(375×812) 화면 검사.
 * 포털 API는 운영 BE 미배포 상태이므로 route 응답 고정 후 화면만 검사(notification-badge 스펙과 동일 방식).
 * 터치 영역 기준: 주요 동작 버튼 40px 이상, 보조 버튼 32px 이상(디자인 시스템의 compact 보조 버튼 허용).
 */

const STUDENT = { role: 'STUDENT', name: '성적 검사', onboarded: true, verified: false, consented: true };

type PortalStatus = {
  status: 'DISABLED' | 'DISCONNECTED' | 'ACTIVE' | 'AUTH_FAILED';
  portalId: string | null;
  lastCheckedAt: string | null;
  connectedAt: string | null;
  gradeCount: number;
  gradesEnabled: boolean;
  newConnectionPaused: boolean;
  message: string | null;
};

const status = (overrides: Partial<PortalStatus> = {}): PortalStatus => ({
  status: 'DISCONNECTED',
  portalId: null,
  lastCheckedAt: null,
  connectedAt: null,
  gradeCount: 0,
  gradesEnabled: true,
  newConnectionPaused: false,
  message: '포털 계정을 연동하면 성적이 입력될 때 알림을 보내 드려요.',
  ...overrides,
});

const grade = (overrides: Record<string, unknown> = {}) => ({
  term: '2026-2학기',
  courseCode: 'GRC2101',
  courseName: '자료구조',
  section: '01',
  category: '전공필수',
  credits: '3',
  grade: 'A+',
  score: '95',
  evaluation: '평가완료',
  professor: '김교수',
  published: true,
  ...overrides,
});

const grades = (items: unknown[], checkedAt = '2026-12-14T03:00:00Z') => ({ items, checkedAt });

const PROFILE = { id: 1, nickname: '성적 검사', primaryDepartmentId: null, admissionYear: 2026, departmentIds: [], organizationIds: [], categoryIds: [] };
const SETTINGS = { newNotice: true, eventStart: true, deadlineSoon: true, urgent: true };

async function openMy(page: Page, portalStatus: PortalStatus, gradeItems: unknown[] = []) {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.addInitScript((value) => localStorage.setItem('moagwa-session', JSON.stringify(value)), STUDENT);
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/portal/status') return route.fulfill({ json: portalStatus });
    if (path === '/api/portal/grades') return route.fulfill({ json: grades(gradeItems) });
    if (path === '/api/portal/connect') return route.fulfill({ json: status({ status: 'ACTIVE', gradeCount: 0 }) });
    if (path === '/api/portal/disconnect') return route.fulfill({ status: 204 });
    if (path === '/api/me/profile') return route.fulfill({ json: PROFILE });
    if (path === '/api/me/notification-settings') return route.fulfill({ json: SETTINGS });
    if (path === '/api/me/bookmarks') return route.fulfill({ json: [] });
    if (path === '/api/stream') return route.fulfill({ status: 204 });
    return route.fulfill({ json: [] });
  });
  await page.goto('/my');
  await expect(page.getByRole('heading', { name: '성적 알림' })).toBeVisible();
}

/** 문서·성적 구역의 가로 넘침 검사(scrollWidth <= clientWidth)와 화면 밖 요소 검사 */
async function expectNoHorizontalOverflow(page: Page, name: string) {
  const metrics = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const card = document.querySelector('.portal-grade-list') ?? document.querySelector('.form-card');
    const overflowing = card
      ? Array.from(card.querySelectorAll('*'))
        .map((el) => ({ el, rect: el.getBoundingClientRect() }))
        .filter(({ rect }) => rect.width > 0 && (rect.right > width + 1 || rect.left < -1))
        .map(({ el, rect }) => `${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ')[0]}(${Math.round(rect.left)}~${Math.round(rect.right)})`)
      : [];
    return {
      clientWidth: width,
      documentScrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      overflowing: overflowing.slice(0, 10),
    };
  });
  await writeFile(test.info().outputPath(`${name}.json`), JSON.stringify(metrics, null, 2));
  expect(metrics.overflowing, '성적 구역 내 화면 밖 요소').toEqual([]);
  expect(metrics.documentScrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
  expect(metrics.bodyScrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
}

/** 터치 영역 크기 검사(높이 기준) */
async function expectTouchHeight(locator: ReturnType<Page['locator']>, minimum: number) {
  const box = (await locator.boundingBox())!;
  expect(box.height, `터치 영역 높이 ${box.height}px (기준 ${minimum}px)`).toBeGreaterThanOrEqual(minimum);
  return box;
}

test('연동 전 화면: 안내와 연동 버튼 노출, 가로 넘침 없음', async ({ page }) => {
  await openMy(page, status());

  await expect(page.getByText('연동 안 함')).toBeVisible();
  const connect = page.getByRole('button', { name: '포털 계정 연동하기' });
  await expect(connect).toBeVisible();
  await expect(connect).toBeEnabled();
  await expect(page.locator('.portal-pause-notice[role="note"]')).toHaveCount(0);
  await expectTouchHeight(connect, 40);
  await expectNoHorizontalOverflow(page, 'portal-disconnected-375');
});

test('연동 중단 화면: 약관 안내 문구 노출, 연동 버튼 비활성, 가로 넘침 없음', async ({ page }) => {
  await openMy(page, status({
    newConnectionPaused: true,
    message: '학교 측 공식 확인 전까지 신규 트리니티 연동을 일시 중단했어요.',
  }));

  await expect(page.getByText('연동 안 함')).toBeVisible();
  const notice = page.locator('.portal-pause-notice[role="note"]');
  await expect(notice).toBeVisible();
  await expect(notice).toContainText('신규 트리니티 연동을 일시 중단했어요');
  await expect(notice).toContainText('uCUPS 통합ID 이용약관 제20조 제2항');
  await expect(notice).toContainText('제3자에게 이용하게 하는 행위를 금지');
  await expect(notice).toContainText('이미 연동하신 경우에는 언제든 연동을 해제하실 수 있어요');

  const connect = page.getByRole('button', { name: '포털 계정 연동하기' });
  await expect(connect).toBeVisible();
  await expect(connect).toBeDisabled();
  await expect(page.locator('dialog.portal-connect-dialog')).toHaveCount(0);
  await expectNoHorizontalOverflow(page, 'portal-paused-375');
});

test('연동 창: 모바일 화면 내 배치, 입력·버튼 터치 가능', async ({ page }) => {
  await openMy(page, status());

  await page.getByRole('button', { name: '포털 계정 연동하기' }).click();
  const dialog = page.locator('dialog.portal-connect-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading', { name: '포털 계정 연동' })).toBeVisible();

  // 화면(375×812) 이탈 금지
  const box = (await dialog.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(375);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(812);

  const id = dialog.getByLabel('포털 아이디');
  const password = dialog.getByLabel('포털 비밀번호');
  await expect(id).toBeVisible();
  await expect(password).toBeVisible();
  await expect(dialog.getByText('비밀번호는 암호화해 저장하고 성적을 확인할 때만 써요', { exact: false })).toBeVisible();

  // 입력 전에는 연동 버튼 비활성
  const submit = dialog.getByRole('button', { name: '연동하기' });
  await expect(submit).toBeDisabled();
  await id.fill('20211234');
  await password.fill('pw-1234');
  await expect(submit).toBeEnabled();
  await expectTouchHeight(submit, 40);
  await expectTouchHeight(dialog.getByRole('button', { name: '취소' }), 32);

  await dialog.getByRole('button', { name: '취소' }).click();
  await expect(dialog).toBeHidden();
});

test('연동된 화면: 비공개·미평가·평가제외 배지 노출, 가로 넘침 없음', async ({ page }) => {
  await openMy(page, status({
    status: 'ACTIVE', portalId: '2021**34', gradeCount: 3,
    lastCheckedAt: '2026-12-14T03:00:00Z', connectedAt: '2026-12-01T00:00:00Z',
    message: '성적이 바뀌면 알려 드려요.',
  }), [
    grade(),
    grade({ courseCode: 'GRC2102', courseName: '운영체제', section: '02', grade: '비공개', score: '비공개', evaluation: '미평가', published: false }),
    grade({ courseCode: 'GRC2103', courseName: '캡스톤디자인', section: '01', category: '전공선택', credits: '2', grade: '비공개', score: '비공개', evaluation: '평가제외', published: false }),
  ]);

  await expect(page.getByText('연동됨')).toBeVisible();
  await expect(page.getByText('2021**34')).toBeVisible();
  await expect(page.getByText('3과목 중 1과목 공개')).toBeVisible();

  const rows = page.locator('.portal-grade-row');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText('자료구조');
  await expect(rows.nth(0)).toContainText('A+ · 95점');
  // 공개 전 과목 "비공개" 배지 + 평가여부 별도 배지
  await expect(rows.nth(1).getByText('비공개')).toBeVisible();
  await expect(rows.nth(1).getByText('미평가')).toBeVisible();
  await expect(rows.nth(2).getByText('평가제외')).toBeVisible();
  await expect(rows.nth(0)).toContainText('전공필수 · 01분반 · 3학점 · 김교수');

  await expectNoHorizontalOverflow(page, 'portal-active-375');
});

test('로그인 거부 계정: 재연동 안내와 버튼 노출', async ({ page }) => {
  await openMy(page, status({
    status: 'AUTH_FAILED', portalId: '2021**34', gradeCount: 0,
    lastCheckedAt: '2026-12-14T03:00:00Z', connectedAt: '2026-12-01T00:00:00Z',
    message: '포털 로그인에 실패해 자동 확인을 멈췄어요. 비밀번호를 확인한 뒤 다시 연동해 주세요.',
  }));

  await expect(page.getByText('다시 연동 필요')).toBeVisible();
  await expect(page.getByText('자동 확인을 멈췄어요', { exact: false })).toBeVisible();
  await expectTouchHeight(page.getByRole('button', { name: '다시 연동하기' }), 40);
  await expectNoHorizontalOverflow(page, 'portal-auth-failed-375');
});

test('연동 중단 중 로그인 거부 계정: 다시 연동하기 숨김, 안내와 연동 해제는 유지', async ({ page }) => {
  await openMy(page, status({
    status: 'AUTH_FAILED', portalId: '2021**34', gradeCount: 0,
    lastCheckedAt: '2026-12-14T03:00:00Z', connectedAt: '2026-12-01T00:00:00Z',
    newConnectionPaused: true,
    message: '포털 로그인에 실패해 자동 확인을 멈췄어요. 비밀번호를 확인한 뒤 다시 연동해 주세요.',
  }));

  await expect(page.getByText('다시 연동 필요')).toBeVisible();
  await expect(page.locator('.portal-pause-notice[role="note"]')).toBeVisible();
  await expect(page.getByText('학교 측 확인 전까지는 다시 연동할 수 없으며', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: '다시 연동하기' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '연동 해제' })).toBeEnabled();
  await expectNoHorizontalOverflow(page, 'portal-auth-failed-paused-375');
});

test('연동 해제: 중단 중에도 두 번 눌러 실행되고 해제 후 연동 전 화면으로 복귀', async ({ page }) => {
  let disconnected = false;
  await page.setViewportSize({ width: 375, height: 812 });
  await page.addInitScript((value) => localStorage.setItem('moagwa-session', JSON.stringify(value)), STUDENT);
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/portal/status') {
      return route.fulfill({
        json: disconnected
          ? status({ newConnectionPaused: true, message: '학교 측 공식 확인 전까지 신규 트리니티 연동을 일시 중단했어요.' })
          : status({ status: 'ACTIVE', portalId: '2021**34', gradeCount: 0, newConnectionPaused: true }),
      });
    }
    if (path === '/api/portal/grades') return route.fulfill({ json: grades([]) });
    if (path === '/api/portal/disconnect') {
      disconnected = true;
      return route.fulfill({ status: 204 });
    }
    if (path === '/api/me/profile') return route.fulfill({ json: PROFILE });
    if (path === '/api/me/notification-settings') return route.fulfill({ json: SETTINGS });
    if (path === '/api/stream') return route.fulfill({ status: 204 });
    return route.fulfill({ json: [] });
  });
  await page.goto('/my');

  await expect(page.locator('.portal-pause-notice[role="note"]')).toBeVisible();
  await expect(page.getByRole('button', { name: '연동 해제' })).toBeEnabled();

  await page.getByRole('button', { name: '연동 해제' }).click();
  await expect(page.getByRole('button', { name: '한 번 더 누르면 연동을 해제해요' })).toBeVisible();
  expect(disconnected, '1회 클릭 시 해제 미실행').toBe(false);

  await page.getByRole('button', { name: '한 번 더 누르면 연동을 해제해요' }).click();
  const connect = page.getByRole('button', { name: '포털 계정 연동하기' });
  await expect(connect).toBeVisible();
  await expect(connect).toBeDisabled();
  expect(disconnected).toBe(true);
});

test('로그인 화면 트리니티: 신규 연동 일시 중단 안내와 기존 연동자 로그인 안내 노출', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/login');
  await page.getByRole('button', { name: /학생으로 시작/ }).click();
  await page.getByRole('button', { name: '트리니티로 로그인' }).click();

  const notice = page.locator('.portal-pause-notice[role="note"]');
  await expect(notice).toBeVisible();
  await expect(notice).toContainText('uCUPS 통합ID 이용약관 제20조 제2항');
  await expect(notice).toContainText('이미 연동하신 경우에는 언제든 연동을 해제하실 수 있어요');
  await expect(page.getByText('처음 연동하는 계정은 지금 트리니티로 로그인할 수 없어요', { exact: false })).toBeVisible();
  await expect(page.getByLabel('트리니티 아이디(학번)')).toBeVisible();
  await expectNoHorizontalOverflow(page, 'login-portal-paused-375');
});
