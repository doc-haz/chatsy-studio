/** Stable AAD scopes for vault tokens stored outside SQLite JSON envelopes. */
export const CREDENTIAL_SCOPES = {
  localAgentEnvironment: 'chatsy:local-agent-env:v1',
  mcpOAuth: 'chatsy:mcp-oauth:v1',
  mcpOAuthFile: (fileName: string) => `chatsy:mcp-oauth-file:${fileName}:v1`,
  copilotToken: 'chatsy:copilot-token:v1',
  remoteIdentity: 'chatsy:remote-identity:v1',
  remoteIdentityJournal: 'chatsy:remote-identity-journal:v1',
  pluginSecret: (pluginId: string, key: string) => `chatsy:plugin:${pluginId}:${key}:v1`,
  credentialBackup: 'chatsy-vault-backup:v1'
} as const
