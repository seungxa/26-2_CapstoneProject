
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  blankRecord,
  collegeAffiliations,
  emptyArchive,
  fieldGroups,
  groupInfo,
  highSchoolAffiliations,
  normalizeArchive,
  opicGrades,
  type Archive,
  type Field,
  type GroupKey,
  type RecordData,
} from '../lib/archiveFields'

type Entry = {
  id: number
  values: RecordData
}

type EntryGroups = Record<GroupKey, Entry[]>

let nextEntryId = 0

function makeEntry(values: RecordData): Entry {
  return {
    id: ++nextEntryId,
    values: { ...values },
  }
}

function toEntries(archive: Archive): EntryGroups {
  return {
    education: archive.education.map(makeEntry),
    experience: archive.experience.map(makeEntry),
    military: archive.military.map(makeEntry),
    language: archive.language.map(makeEntry),
    license: archive.license.map(makeEntry),
    activity: archive.activity.map(makeEntry),
    award: archive.award.map(makeEntry),
  }
}

function hasContent(values: RecordData) {
  return Object.values(values).some(
    value => value.trim().length > 0
  )
}

function ProfileField({
  field,
  value,
  onChange,
  optionsOverride,
}: {
  field: Field
  value: string
  onChange: (value: string) => void
  optionsOverride?: string[]
}) {
  const choices = optionsOverride ?? field.options

  return (
    <label className="archive-field">
      <span>{field.label}</span>

      {choices ? (
        <select
          value={value}
          onChange={e => onChange(e.target.value)}
        >
          <option value="">Select</option>
          {value && !choices.includes(value) && (
            <option value={value}>{value}</option>
          )}
          {choices.map(choice => (
            <option key={choice} value={choice}>
              {choice}
            </option>
          ))}
        </select>
      ) : field.type === 'textarea' ? (
        <textarea
          value={value}
          maxLength={20000}
          placeholder={field.placeholder ?? field.label}
          onChange={e => onChange(e.target.value)}
          rows={4}
        />
      ) : (
        <input
          type={field.type ?? 'text'}
          value={value}
          maxLength={20000}
          placeholder={field.placeholder ?? field.label}
          step={field.type === 'number' ? 'any' : undefined}
          onChange={e => onChange(e.target.value)}
        />
      )}
    </label>
  )
}

export default function Profile() {
  const [profile, setProfile] = useState<RecordData>(
    () => blankRecord('profile')
  )

  const [entries, setEntries] = useState<EntryGroups>(
    () => toEntries(emptyArchive())
  )

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [showSaveModal, setShowSaveModal] = useState(false)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    let active = true

    async function loadProfile() {
      try {
        const { data: auth, error: authError } =
          await supabase.auth.getUser()

        if (authError) throw authError
        if (!auth.user) {
          throw new Error('Please log in first.')
        }

        const { data, error: dbError } = await supabase
          .from('profiles')
          .select('archive')
          .eq('user_id', auth.user.id)
          .maybeSingle()

        if (dbError) throw dbError
        if (!active) return

        const archive = normalizeArchive(data?.archive)

        if (!archive.profile.email) {
          archive.profile.email = auth.user.email ?? ''
        }

        setProfile(archive.profile)
        setEntries(toEntries(archive))
        setDirty(false)
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Could not load your profile.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadProfile()

    return () => {
      active = false
    }
  }, [])

  function updateProfile(key: string, value: string) {
    setProfile(previous => ({
      ...previous,
      [key]: value,
    }))
    setDirty(true)
  }

  function updateEntry(
    group: GroupKey,
    id: number,
    key: string,
    value: string
  ) {
    setEntries(previous => ({
      ...previous,
      [group]: previous[group].map(entry => {
        if (entry.id !== id) return entry

        const values = { ...entry.values, [key]: value }

        // Changing the school level clears the previous field choice.
        if (group === 'education' && key === 'tier') {
          values.affiliation = ''
        }

        // Changing the test clears the previous OPIc grade.
        if (group === 'language' && key === 'exam') {
          values.grade = ''
        }

        return { ...entry, values }
      }),
    }))
    setDirty(true)
  }

  function addEntry(group: GroupKey) {
    if (entries[group].length >= 100) {
      setError('You can add up to 100 entries per section.')
      return
    }

    setEntries(previous => ({
      ...previous,
      [group]: [
        ...previous[group],
        makeEntry(blankRecord(group)),
      ],
    }))
    setDirty(true)
    setError('')
  }

  function removeEntry(group: GroupKey, id: number) {
    setEntries(previous => ({
      ...previous,
      [group]: previous[group].filter(
        entry => entry.id !== id
      ),
    }))
    setDirty(true)
  }

  function buildArchive(): Archive {
    const getItems = (group: GroupKey) =>
      entries[group]
        .map(entry => ({ ...entry.values }))
        .filter(hasContent)

    return {
      schemaVersion: '1',
      profile: { ...profile },
      education: getItems('education'),
      experience: getItems('experience'),
      military: getItems('military'),
      language: getItems('language'),
      license: getItems('license'),
      activity: getItems('activity'),
      award: getItems('award'),
    }
  }

  function validateArchive(archive: Archive): string | null {
    const tiers = new Set<string>()

    for (const school of archive.education) {
      if (!school.tier) {
        return 'Please choose a school level for each education entry.'
      }

      if (tiers.has(school.tier)) {
        return (
          `School level "${school.tier}" is used more than once. ` +
          'The extension may skip autofilling one of these entries.'
        )
      }

      tiers.add(school.tier)
    }

    const allRecords: RecordData[] = [archive.profile]

    for (const group of groupInfo) {
      if (archive[group.key].length > 100) {
        return `${group.title} can have up to 100 entries.`
      }

      allRecords.push(...archive[group.key])
    }

    for (const record of allRecords) {
      for (const value of Object.values(record)) {
        if (typeof value !== 'string') {
          return 'Every value must be text.'
        }

        if (value.length > 20000) {
          return 'Each value can be up to 20,000 characters.'
        }
      }
    }

    const email = archive.profile.email.trim()

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return 'Please check the email format.'
    }

    const postcode = archive.profile.postcode.trim()

    if (postcode && !/^\d{5}$/.test(postcode)) {
      return 'Postcode must be 5 digits.'
    }

    const json = JSON.stringify(archive, null, 2)
    const bytes = new TextEncoder().encode(json).length

    if (bytes > 2 * 1024 * 1024) {
      return 'The JSON file must be 2 MB or smaller to export.'
    }

    return null
  }

  async function handleSave() {
    setError('')

    const archive = buildArchive()
    const validationError = validateArchive(archive)

    if (validationError) {
      setError(validationError)
      return
    }

    setSaving(true)

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser()

      if (authError) throw authError
      if (!auth.user) {
        throw new Error('Please log in first.')
      }

      const { error: saveError } = await supabase
        .from('profiles')
        .upsert(
          {
            user_id: auth.user.id,
            archive,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        )

      if (saveError) throw saveError

      setDirty(false)
      setShowSaveModal(true)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not save your profile.'
      )
    } finally {
      setSaving(false)
    }
  }

  function handleExport() {
    setError('')

    const archive = buildArchive()
    const validationError = validateArchive(archive)

    if (validationError) {
      setError(validationError)
      return
    }

    if (
      dirty &&
      !window.confirm(
        'You have changes that are not saved yet. ' +
        'Download the JSON with what you have entered now?'
      )
    ) {
      return
    }

    const json = JSON.stringify(archive, null, 2)
    const blob = new Blob([json], {
      type: 'application/json;charset=utf-8',
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = 'jobseeker-archive.json'
    document.body.appendChild(link)
    link.click()
    link.remove()

    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  if (loading) {
    return (
      <main className="profile-page">
        <h1>My Profile</h1>
        <p>Loading your profile…</p>
      </main>
    )
  }

  if (loadError) {
    return (
      <main className="profile-page">
        <h1>My Profile</h1>
        <p role="alert">{loadError}</p>
        <button onClick={() => window.location.reload()}>
          Try again
        </button>
      </main>
    )
  }

  return (
    <main className="profile-page">
      <h1>My Profile</h1>

      <p className="archive-description">
        Enter the information you need for job applications.
        Leave any fields that don’t apply to you blank.
      </p>

      <nav className="profile-section-nav" aria-label="Profile sections">
        <a href="#profile-basics">Basic info</a>
        {groupInfo.map(group => (
          <a key={group.key} href={`#profile-${group.key}`}>{group.title}</a>
        ))}
        <a href="#profile-actions">Save &amp; export</a>
      </nav>

      {error && (
        <p className="archive-error" role="alert">
          {error}
        </p>
      )}

      {/* Basic info */}
      <section id="profile-basics" className="profile-section">
        <h2>Basic info</h2>

        <div className="profile-grid">
          {fieldGroups.profile.map(field => (
            <ProfileField
              key={field.key}
              field={field}
              value={profile[field.key] ?? ''}
              onChange={value =>
                updateProfile(field.key, value)
              }
            />
          ))}
        </div>
      </section>

      {/* One section per record type */}
      {groupInfo.map(group => (
        <section
          key={group.key}
          id={`profile-${group.key}`}
          className="profile-section"
        >
          <h2>{group.title}</h2>

          {entries[group.key].length === 0 && (
            <p className="archive-empty">
              No {group.title.toLowerCase()} added yet.
              Use the button below to add one.
            </p>
          )}

          {entries[group.key].map((entry, index) => (
            <div
              className="archive-entry"
              key={entry.id}
            >
              <div className="archive-entry-header">
                <h3>
                  {group.itemName} {index + 1}
                </h3>

                <button
                  type="button"
                  className="delete-button"
                  onClick={() =>
                    removeEntry(group.key, entry.id)
                  }
                >
                  Delete
                </button>
              </div>

              <div className="profile-grid">
                {fieldGroups[group.key].map(field => {
                  let choices: string[] | undefined

                  if (
                    group.key === 'education' &&
                    field.key === 'affiliation'
                  ) {
                    const tier = entry.values.tier

                    if (tier === '고등학교') {
                      choices = highSchoolAffiliations
                    } else if (tier) {
                      choices = collegeAffiliations
                    }
                  }

                  if (
                    group.key === 'language' &&
                    field.key === 'grade' &&
                    entry.values.exam === 'OPIc'
                  ) {
                    choices = opicGrades
                  }

                  return (
                    <ProfileField
                      key={field.key}
                      field={field}
                      value={entry.values[field.key] ?? ''}
                      optionsOverride={choices}
                      onChange={value =>
                        updateEntry(
                          group.key,
                          entry.id,
                          field.key,
                          value
                        )
                      }
                    />
                  )
                })}
              </div>
            </div>
          ))}

          <button
            type="button"
            className="add-button"
            disabled={entries[group.key].length >= 100}
            onClick={() => addEntry(group.key)}
          >
            + Add {group.itemName.toLowerCase()}
          </button>
        </section>
      ))}

      {/* Save & export */}
      <div id="profile-actions" className="archive-actions">
        <button
          type="button"
          className="archive-save-button"
          disabled={saving}
          onClick={() => void handleSave()}
        >
          {saving ? 'Saving…' : 'Save Profile'}
        </button>

        <button
          type="button"
          className="archive-export-button"
          onClick={handleExport}
        >
          Export JSON
        </button>
      </div>

      <p className="archive-privacy">
        The JSON file contains personal information such as your name, contact details, and address.
        After importing it into the extension, securely delete the downloaded file.
      </p>

      {/* Saved dialog */}
      {showSaveModal && (
        <div
          className="archive-modal-overlay"
          onClick={() => setShowSaveModal(false)}
        >
          <div
            className="archive-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="archive-modal-title"
            onClick={e => e.stopPropagation()}
          >
            <div className="archive-modal-icon">✓</div>
            <h2 id="archive-modal-title">Saved!</h2>
            <p>Your profile has been saved.</p>

            <button
              type="button"
              onClick={() => setShowSaveModal(false)}
            >
              OK
            </button>
          </div>
        </div>
      )}
    </main>
  )
}
