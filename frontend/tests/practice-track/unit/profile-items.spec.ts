import { expect, test } from '@playwright/test';
import { profileItems, MAX_PROFILE_ITEMS } from '../../../src/features/practice-track/practice/profile';

test('picks interview items from the team Profile archive and leaves personal details out', () => {
  const archive = {
    schemaVersion: '1',
    profile: { name: '홍길동', phone: '010-0000-0000', email: 'a@b.c' },
    experience: [{ company: ' 카카오 ', role: '서버 개발 인턴' }, { company: '라인', role: '', department: '플랫폼팀' }],
    activity: [{ title: '교내 해커톤', description: '팀장으로\n일정을 맡음' }],
    award: [{ title: '캡스톤 디자인 대상' }, { title: '' }],
    license: [{ credential: '정보처리기사' }],
    education: [{ school: '성균관대학교', major: '소프트웨어학' }, { school: '고등학교', major: '' }],
  };
  expect(profileItems(archive)).toEqual([
    { kind: 'experience', title: '카카오', role: '서버 개발 인턴' },
    { kind: 'experience', title: '라인', role: '플랫폼팀' },
    { kind: 'activity', title: '교내 해커톤', detail: '팀장으로 일정을 맡음' },
    { kind: 'award', title: '캡스톤 디자인 대상' },
    { kind: 'license', title: '정보처리기사' },
    { kind: 'education', title: '소프트웨어학' },
  ]);
  expect(JSON.stringify(profileItems(archive))).not.toMatch(/홍길동|010|성균관/);
});

test('tolerates missing or malformed archives and caps the count', () => {
  expect(profileItems(null)).toEqual([]);
  expect(profileItems({ experience: 'x', award: [null, 3] })).toEqual([]);
  const many = { award: Array.from({ length: 30 }, (_, i) => ({ title: `상${i}` })) };
  expect(profileItems(many)).toHaveLength(MAX_PROFILE_ITEMS);
  expect(profileItems({ award: [{ title: '같은 상' }, { title: '같은 상' }] })).toHaveLength(1);
});
