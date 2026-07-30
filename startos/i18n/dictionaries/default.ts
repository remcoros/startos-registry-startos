export const DEFAULT_LANG = 'en_US'

const dict = {
  // main.ts
  'Starting StartOS Registry!': 0,
  'Web API': 1,
  'The web API is ready': 2,
  'The API is unreachable': 3,
  'Registry Browser': 24,
  'The registry browser is ready': 25,
  'The registry browser is unreachable': 26,

  // interfaces.ts
  'The web API of your custom registry.': 4,
  'Browse packages from your custom registry.': 27,

  // actions/config.ts
  'Configure Registry': 5,
  'Set the name, icon, and categories of your registry': 6,
  'Set the name, icon, and default URL of your registry': 28,
  'Registry Name': 7,
  'Registry Icon': 8,
  'Must be a valid data URL or http(s) URL (e.g. data:image/png;base64,abc123... or https://example.com/icon.png)': 9,
  'Default Registry URL': 29,
  'The URL shown as the default registry in the registry browser.': 30,
  'Changing this URL restarts the registry browser.': 31,
  'No public domain or plugin URL is available': 32,
  'Add a public domain or plugin URL before choosing this.': 33,

  // actions/addAdmin.ts
  'Add Administrator': 10,
  'Add an admin to this registry': 11,
  Label: 12,
  Contact: 13,
  Email: 14,
  Matrix: 15,
  Username: 16,
  'Must be a valid matrix username (e.g. @user:domain.com)': 17,
  'Public Key': 18,

  // actions/removeAdmin.ts
  'Remove Administrator': 19,
  'Remove an administrator from this registry': 20,
  Users: 21,

  // init/adminTasks.ts
  'Set basic information about your registry': 22,
  'Add an administrator to your registry': 23,
} as const

/**
 * Plumbing. DO NOT EDIT.
 */
export type I18nKey = keyof typeof dict
export type LangDict = Record<(typeof dict)[I18nKey], string>
export default dict
