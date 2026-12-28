export { TasteCryptoError, openTastePayload, sealTastePayload, isTasteSealedPayload } from './crypto/tasteCrypto'
export {
  TasteStore,
  TasteStoreError,
  TASTE_STORE_AAD,
  TASTE_STORE_FORMAT,
  TASTE_STORE_VERSION,
  type TasteKeyProvider,
  type TasteStoreErrorCode,
  type TasteStoreOptions
} from './store/tasteStore'
export {
  resolveTastePreferences,
  type TasteResolutionContext,
  type TasteResolutionResult
} from './resolution/tasteResolver'
export {
  TasteLearningEngine,
  type TasteCorrectionInput,
  type TasteLearningSource
} from './learning/tasteLearningEngine'
export {
  compileTasteContext,
  TASTE_CONSERVATIVE_CONTEXT_WINDOW,
  TASTE_CONTEXT_BUDGET_RATIO,
  TASTE_DEFAULT_MAX_TOKENS,
  type TasteCompiledContext
} from './context/tasteContextCompiler'
export { TasteRegistryRecorder } from './registry/tasteRegistryRecorder'
export { createTasteKeyProvider } from './vaultKeyProvider'
export { createCredentialVaultTastePort, subscribeCredentialVaultStatus } from './credentialVaultPort'
export { TasteService, type TasteServiceFeatures, type TasteServiceOptions } from './tasteService'
export { getTasteService, isTasteEnabled, isTasteAutoLearnEnabled, resetTasteRuntime } from './tasteRuntime'
export { prepareTasteMemoryTurn, type PrepareTasteMemoryTurnInput } from './conversation/tasteMemoryTurn'
export {
  executeTasteMemoryTurn,
  buildTasteMemoryOperationPromptBlock,
  type TasteMemoryExecutionInput,
  type TasteMemoryOperationName,
  type TasteMemoryOperationResult,
  type TasteMemoryOperationStatus,
  type TasteMemoryTurnContext
} from './memory/tasteMemoryOperations'
export {
  buildTasteMemoryPromptBlock,
  compileTasteMemoryContext,
  formatTasteMemoryLine,
  TASTE_MEMORY_CONTEXT_BUDGET_RATIO,
  TASTE_MEMORY_DEFAULT_MAX_TOKENS,
  type TasteCompiledMemoryContext,
  type TasteMemoryCompileOptions
} from './context/tasteMemoryCompiler'
export { TasteMemoryEngine, tokenizeMemoryText } from './memory/tasteMemoryEngine'
export { computeMemoryFingerprint, normalizeMemoryText } from './memory/tasteMemoryFingerprint'
export {
  sameTasteScope,
  sameAuthorizedText,
  sameAuthorizedValue,
  stableAuthorizationValueKey,
  type TasteMemoryAuthorization,
  type TasteMemoryAuthorizedContent,
  type TasteMemoryAuthorizedOperation,
  type TasteMemoryAuthorizedTarget
} from './memory/tasteMemoryAuthorization'
export {
  extractAutoLearningCandidates,
  parseTasteMemoryIntent,
  type TasteAutoLearningCandidate,
  type TasteMemoryIntent
} from './memory/tasteMemoryIntent'
export {
  buildTasteContextBlock,
  buildTastePromptBlock,
  conservativeTasteProfile
} from './conversation/tastePromptContext'
export {
  createVaultPort,
  VaultPortError,
  VAULT_PORT_CONTRACT_VERSION,
  type VaultPort,
  type VaultPortSource
} from './vaultPort'
