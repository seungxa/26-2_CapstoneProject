
export type GroupKey =
  | 'education'
  | 'experience'
  | 'military'
  | 'language'
  | 'license'
  | 'activity'
  | 'award'

export type RecordData = Record<string, string>

export type Archive = {
  schemaVersion: '1'
  profile: RecordData
} & Record<GroupKey, RecordData[]>

export type Field = {
  key: string
  label: string
  type?: 'text' | 'email' | 'date' | 'month' | 'number' | 'textarea'
  options?: string[]
  placeholder?: string
}

const options = (items: string) => items.split('|')

export const groupInfo: {
  key: GroupKey
  title: string
  itemName: string
}[] = [
  { key: 'education', title: 'Education', itemName: 'School' },
  { key: 'experience', title: 'Experience', itemName: 'Job' },
  { key: 'military', title: 'Military service', itemName: 'Service record' },
  { key: 'language', title: 'Languages', itemName: 'Language' },
  { key: 'license', title: 'Certificates', itemName: 'Certificate' },
  { key: 'activity', title: 'Activities', itemName: 'Activity' },
  { key: 'award', title: 'Awards', itemName: 'Award' },
]

export const fieldGroups: Record<'profile' | GroupKey, Field[]> = {
  profile: [
    { key: 'name', label: 'Name (Korean)' },
    { key: 'nameHanja', label: 'Name (Hanja)' },
    { key: 'nameEnglish', label: 'Name (English)' },
    { key: 'birth', label: 'Birth date', type: 'date' },
    { key: 'gender', label: 'Gender', options: options('남성|여성') },
    {
      key: 'veteran',
      label: 'Veteran status',
      options: options('비대상|대상'),
    },
    { key: 'veteranNumber', label: 'Veteran number' },
    {
      key: 'disability',
      label: 'Disability',
      options: options('비대상|대상'),
    },
    { key: 'email', label: 'Email', type: 'email' },
    { key: 'phone', label: 'Mobile', placeholder: '010-1234-5678' },
    { key: 'emergencyPhone', label: 'Emergency contact' },
    { key: 'postcode', label: 'Postcode', placeholder: '5 digits' },
    { key: 'address', label: 'Address (road name)' },
    { key: 'addressDetail', label: 'Address detail' },
  ],

  education: [
    {
      key: 'tier',
      label: 'School level',
      options: options(
        '고등학교|전문대학|대학교|편입대학교|대학원|대학원(석사)|대학원(박사)'
      ),
    },
    { key: 'school', label: 'School' },
    {
      key: 'location',
      label: 'Location',
      options: options(
        '서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|해외'
      ),
    },
    { key: 'affiliation', label: 'Field' },
    { key: 'major', label: 'Major' },
    { key: 'doubleMajor', label: 'Double major' },
    { key: 'minor', label: 'Minor' },
    { key: 'start', label: 'Start', type: 'month' },
    { key: 'end', label: 'Graduation (expected)', type: 'month' },
    {
      key: 'status',
      label: 'Status',
      options: options('졸업|졸업예정|재학|휴학|중퇴|수료'),
    },
    {
      key: 'degree',
      label: 'Degree',
      options: options('전문학사|학사|석사|박사'),
    },
    { key: 'gpa', label: 'GPA', type: 'number' },
    {
      key: 'scale',
      label: 'GPA scale',
      options: options('4.5|4.3|4.0|100'),
    },
  ],

  experience: [
    { key: 'company', label: 'Company' },
    { key: 'department', label: 'Department' },
    { key: 'role', label: 'Role' },
    { key: 'position', label: 'Position' },
    {
      key: 'employmentType',
      label: 'Employment type',
      options: options('정규직|계약직|인턴|파견직|수습|아르바이트|기타'),
    },
    { key: 'start', label: 'Start', type: 'month' },
    { key: 'end', label: 'End', type: 'month' },
    {
      key: 'status',
      label: 'Status',
      options: options('재직|퇴사'),
    },
    {
      key: 'leaving',
      label: 'Reason for leaving',
      options: options('계약만료|이직|학업|개인사정|권고사직|기타'),
    },
    { key: 'description', label: 'Duties', type: 'textarea' },
  ],

  military: [
    {
      key: 'serviceStatus',
      label: 'Service status',
      options: options('군필|미필|면제|복무중|해당없음'),
    },
    {
      key: 'branch',
      label: 'Branch',
      options: options(
        '육군|해군|공군|해병대|의무경찰|의무소방|사회복무요원|기타'
      ),
    },
    {
      key: 'specialty',
      label: 'Specialty',
      options: options(
        '보병|행정|통신|수송|의무|공병|포병|기갑|헌병|정보|기타'
      ),
    },
    {
      key: 'rankName',
      label: 'Rank',
      options: options(
        '이병|일병|상병|병장|하사|중사|상사|소위|중위|대위|기타'
      ),
    },
    { key: 'start', label: 'Service start', type: 'date' },
    { key: 'end', label: 'Service end', type: 'date' },
    {
      key: 'discharge',
      label: 'Discharge reason',
      options: options('만기전역|의가사전역|의병전역|소집해제|기타'),
    },
    { key: 'exemption', label: 'Exemption reason' },
  ],

  language: [
    {
      key: 'languageName',
      label: 'Language',
      options: options('영어|일본어|중국어|독일어|프랑스어|스페인어|기타'),
    },
    {
      key: 'exam',
      label: 'Test',
      options: options(
        'TOEIC|TOEIC-Speaking|TOEFL(IBT)|New TEPS|OPIc|JLPT|JPT|HSK|기타'
      ),
    },
    { key: 'score', label: 'Score', type: 'number' },
    { key: 'grade', label: 'Grade', placeholder: 'e.g. IH, AL, N1' },
    { key: 'number', label: 'Registration no.' },
    { key: 'date', label: 'Date acquired', type: 'date' },
    {
      key: 'speaking',
      label: 'Speaking',
      options: options('상|중|하'),
    },
    {
      key: 'reading',
      label: 'Reading',
      options: options('상|중|하'),
    },
    {
      key: 'writing',
      label: 'Writing',
      options: options('상|중|하'),
    },
  ],

  license: [
    { key: 'credential', label: 'Certificate' },
    { key: 'grade', label: 'Grade' },
    { key: 'number', label: 'Registration no.' },
    { key: 'issuer', label: 'Issuer' },
    { key: 'date', label: 'Date acquired', type: 'date' },
  ],

  activity: [
    { key: 'title', label: 'Activity' },
    { key: 'organization', label: 'Organizer' },
    {
      key: 'category',
      label: 'Type',
      options: options(
        '동아리|대외활동|봉사활동|프로젝트|교육|해외경험|기타'
      ),
    },
    { key: 'start', label: 'Start', type: 'month' },
    { key: 'end', label: 'End', type: 'month' },
    { key: 'description', label: 'Description', type: 'textarea' },
  ],

  award: [
    { key: 'title', label: 'Award' },
    { key: 'organization', label: 'Awarded by' },
    { key: 'date', label: 'Date', type: 'date' },
    { key: 'rank', label: 'Rank' },
  ],
}

export const highSchoolAffiliations = options(
  '인문계|자연계|예체능계|외국어계|실업계(특성화)|기타'
)

export const collegeAffiliations = options(
  '인문|사회|상경|자연|공학|의약|간호|사범|법과|예체능|농림|가정|기타'
)

export const opicGrades = options(
  'AL|IH|IM3|IM2|IM1|IL|NH|NM|NL'
)

export function blankRecord(group: 'profile' | GroupKey): RecordData {
  return Object.fromEntries(
    fieldGroups[group].map(field => [field.key, ''])
  )
}

export function emptyArchive(): Archive {
  return {
    schemaVersion: '1',
    profile: blankRecord('profile'),
    education: [],
    experience: [],
    military: [],
    language: [],
    license: [],
    activity: [],
    award: [],
  }
}

export function normalizeArchive(input: unknown): Archive {
  const archive = emptyArchive()

  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return archive
  }

  const source = input as Record<string, unknown>

  function normalizeRecord(
    group: 'profile' | GroupKey,
    value: unknown
  ): RecordData {
    const record =
      value && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : {}

    return Object.fromEntries(
      fieldGroups[group].map(field => {
        const fieldValue = record[field.key]
        return [field.key, typeof fieldValue === 'string' ? fieldValue : '']
      })
    )
  }

  archive.profile = normalizeRecord('profile', source.profile)

  for (const { key } of groupInfo) {
    const items = Array.isArray(source[key]) ? source[key] : []

    archive[key] = items
      .slice(0, 100)
      .map(item => normalizeRecord(key, item))
  }

  return archive
}
