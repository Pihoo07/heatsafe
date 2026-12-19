
import {
  AuthenticationDetails,
  CognitoUser,
  CognitoUserAttribute,
  CognitoUserPool,
} from 'amazon-cognito-identity-js'

const AWS_REGION = (
  import.meta.env.VITE_AWS_REGION || ''
).trim()

const USER_POOL_ID = (
  import.meta.env.VITE_COGNITO_USER_POOL_ID || ''
).trim()

const CLIENT_ID = (
  import.meta.env.VITE_COGNITO_CLIENT_ID || ''
).trim()

const USE_MOCK_API =
  import.meta.env.VITE_USE_MOCK_API === 'true'

let userPool = null
let sessionGeneration = 0
let activeSessionRequest = null
let activeSignIn = null

export class AuthError extends Error {
  constructor(message, code = 'AUTH_ERROR') {
    super(message)

    this.name = 'AuthError'
    this.code = code
  }
}

function isMockMode() {
  return USE_MOCK_API
}

function isConfigured() {
  return Boolean(
    AWS_REGION &&
    USER_POOL_ID &&
    CLIENT_ID &&
    USER_POOL_ID.startsWith(`${AWS_REGION}_`)
  )
}

/*
 * Identify the current authentication generation.
 * API requests can use this to detect session changes.
 */
function getSessionGeneration() {
  return sessionGeneration
}

function advanceSessionGeneration() {
  sessionGeneration += 1
  activeSessionRequest = null
  userPool = null

  return sessionGeneration
}

function assertCurrentGeneration(generation) {
  if (generation !== sessionGeneration) {
    throw new AuthError(
      'The authentication session has changed.',
      'AUTH_CANCELLED'
    )
  }
}

/*
 * Use Cognito-compatible storage while preventing
 * stale SDK callbacks from modifying credentials.
 */
function createGuardedStorage(generation) {
  const prefix =
    `CognitoIdentityServiceProvider.${CLIENT_ID}.`

  function canAccess(key) {
    return (
      generation === sessionGeneration &&
      typeof key === 'string' &&
      key.startsWith(prefix)
    )
  }

  return {
    setItem(key, value) {
      if (!canAccess(key)) {
        return
      }

      window.localStorage.setItem(key, value)
    },

    getItem(key) {
      if (!canAccess(key)) {
        return null
      }

      return window.localStorage.getItem(key)
    },

    removeItem(key) {
      if (!canAccess(key)) {
        return
      }

      window.localStorage.removeItem(key)
    },

    clear() {
      if (generation !== sessionGeneration) {
        return
      }

      const storage = window.localStorage
      const keys = []

      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index)

        if (key?.startsWith(prefix)) {
          keys.push(key)
        }
      }

      keys.forEach((key) => {
        storage.removeItem(key)
      })
    },
  }
}

function normalizeEmail(email) {
  return String(email || '').trim()
}

function normalizeAuthError(error) {
  if (error instanceof AuthError) {
    return error
  }

  const code =
    error?.code ||
    error?.name ||
    'AUTH_ERROR'

  const messages = {
    NotAuthorizedException:
      'Incorrect email or password, or your session has expired.',

    UserNotFoundException:
      'Incorrect email or password.',

    UsernameExistsException:
      'An account with this email already exists.',

    UserNotConfirmedException:
      'Please verify your email before signing in.',

    CodeMismatchException:
      'The verification code is incorrect.',

    ExpiredCodeException:
      'The verification code has expired. Request a new code.',

    InvalidPasswordException:
      'Your password does not meet the account password requirements.',

    InvalidParameterException:
      'Please check the information you entered.',

    LimitExceededException:
      'Too many attempts. Please try again later.',

    TooManyRequestsException:
      'Too many requests. Please wait and try again.',

    PasswordResetRequiredException:
      'A password reset is required for this account.',

    NetworkError:
      'Unable to connect. Please check your internet connection.',

    TimeoutError:
      'The authentication request timed out. Please try again.',

    ResourceNotFoundException:
      'The authentication service is not configured correctly.',

    CodeDeliveryFailureException:
      'Unable to deliver the verification code. Please try again later.',

    SecurityError:
      'Browser storage is unavailable. Please allow site storage and try again.',

    QuotaExceededError:
      'Browser storage is unavailable. Please check your browser settings.',
  }

  return new AuthError(
    messages[code] ||
      'Authentication could not be completed. Please try again.',
    code
  )
}

/*
 * Create a Cognito user pool associated with
 * the current authentication generation.
 */
function getUserPool() {
  if (USE_MOCK_API) {
    throw new AuthError(
      'Live authentication is disabled in demonstration mode.',
      'AUTH_MOCK_MODE'
    )
  }

  if (!isConfigured()) {
    throw new AuthError(
      'Cognito authentication has not been configured.',
      'AUTH_NOT_CONFIGURED'
    )
  }

  if (!userPool) {
    userPool = new CognitoUserPool({
      UserPoolId: USER_POOL_ID,
      ClientId: CLIENT_ID,
      Storage: createGuardedStorage(
        sessionGeneration
      ),
    })
  }

  return userPool
}

function createCognitoUser(email) {
  const username = normalizeEmail(email)

  if (!username) {
    throw new AuthError(
      'Please enter your email address.',
      'INVALID_EMAIL'
    )
  }

  return new CognitoUser({
    Username: username,
    Pool: getUserPool(),
    Storage: createGuardedStorage(
      sessionGeneration
    ),
  })
}

function createSessionData(session) {
  if (!session?.isValid()) {
    throw new AuthError(
      'Your session has expired. Please sign in again.',
      'SESSION_EXPIRED'
    )
  }

  const accessToken = session.getAccessToken()
  const idToken = session.getIdToken()

  const accessPayload = accessToken.decodePayload()
  const identityPayload = idToken.decodePayload()

  return {
    user: {
      sub:
        accessPayload.sub ||
        identityPayload.sub ||
        null,

      email:
        identityPayload.email || null,

      username:
        accessPayload.username ||
        identityPayload['cognito:username'] ||
        null,

      emailVerified:
        identityPayload.email_verified === true,
    },

    accessToken: accessToken.getJwtToken(),

    expiresAt:
      accessToken.getExpiration() * 1000,
  }
}

/*
 * Register a new Cognito user.
 */
async function signUp(email, password) {
  const username = normalizeEmail(email)

  if (!username || !password) {
    throw new AuthError(
      'Email and password are required.',
      'INVALID_CREDENTIALS'
    )
  }

  const pool = getUserPool()

  const attributes = [
    new CognitoUserAttribute({
      Name: 'email',
      Value: username,
    }),
  ]

  return new Promise((resolve, reject) => {
    pool.signUp(
      username,
      password,
      attributes,
      [],
      (error, result) => {
        if (error) {
          reject(normalizeAuthError(error))
          return
        }

        resolve({
          email: username,

          userConfirmed:
            result?.userConfirmed === true,

          userSub:
            result?.userSub || null,
        })
      }
    )
  })
}

/*
 * Confirm registration using the email code.
 */
async function confirmSignUp(email, code) {
  const confirmationCode =
    String(code || '').trim()

  if (!confirmationCode) {
    throw new AuthError(
      'Please enter the verification code.',
      'INVALID_VERIFICATION_CODE'
    )
  }

  const cognitoUser = createCognitoUser(email)

  return new Promise((resolve, reject) => {
    cognitoUser.confirmRegistration(
      confirmationCode,
      false,
      (error) => {
        if (error) {
          reject(normalizeAuthError(error))
          return
        }

        resolve({
          success: true,
          email: normalizeEmail(email),
        })
      }
    )
  })
}

/*
 * Request another email verification code.
 */
async function resendConfirmationCode(email) {
  const cognitoUser = createCognitoUser(email)

  return new Promise((resolve, reject) => {
    cognitoUser.resendConfirmationCode(
      (error, result) => {
        if (error) {
          reject(normalizeAuthError(error))
          return
        }

        resolve({
          success: true,

          deliveryDetails:
            result?.CodeDeliveryDetails || null,
        })
      }
    )
  })
}

/*
 * Sign in using Cognito SRP authentication.
 */
async function signIn(email, password) {
  if (!password) {
    throw new AuthError(
      'Please enter your password.',
      'INVALID_CREDENTIALS'
    )
  }

  if (!normalizeEmail(email)) {
    throw new AuthError(
      'Please enter your email address.',
      'INVALID_EMAIL'
    )
  }

  // Validate configuration before modifying
  // the current session generation.
  getUserPool()

  if (activeSignIn) {
    throw new AuthError(
      'A sign-in request is already in progress.',
      'AUTH_BUSY'
    )
  }

  // A new sign-in invalidates any previous
  // session retrieval operations.
  const generation = advanceSessionGeneration()

  const storage = createGuardedStorage(generation)

  // Remove previous credentials for this app client.
  storage.clear()

  const cognitoUser = createCognitoUser(email)

  const authenticationDetails =
    new AuthenticationDetails({
      Username: normalizeEmail(email),
      Password: password,
    })

  const request = Promise.resolve()
    .then(() => {
      assertCurrentGeneration(generation)

      return new Promise((resolve, reject) => {
        const unsupportedChallenge = () => {
          reject(
            new AuthError(
              'This account requires an additional authentication step that HeatSafe does not currently support.',
              'AUTH_CHALLENGE_REQUIRED'
            )
          )
        }

        cognitoUser.authenticateUser(
          authenticationDetails,
          {
            onSuccess(session) {
              try {
                assertCurrentGeneration(generation)

                resolve(
                  createSessionData(session)
                )
              } catch (error) {
                reject(normalizeAuthError(error))
              }
            },

            onFailure(error) {
              try {
                assertCurrentGeneration(generation)
                reject(normalizeAuthError(error))
              } catch (sessionError) {
                reject(sessionError)
              }
            },

            newPasswordRequired:
              unsupportedChallenge,

            mfaRequired:
              unsupportedChallenge,

            totpRequired:
              unsupportedChallenge,

            mfaSetup:
              unsupportedChallenge,

            selectMFAType:
              unsupportedChallenge,

            customChallenge:
              unsupportedChallenge,
          }
        )
      })
    })
    .catch((error) => {
      if (generation === sessionGeneration) {
        // Prevent any later callbacks from
        // modifying this unsuccessful session.
        advanceSessionGeneration()

        createGuardedStorage(
          sessionGeneration
        ).clear()
      }

      throw normalizeAuthError(error)
    })
    .finally(() => {
      if (activeSignIn === request) {
        activeSignIn = null
      }
    })

  activeSignIn = request

  return request
}

/*
 * Restore or refresh the current Cognito session.
 *
 * Concurrent requests share the same operation
 * instead of triggering duplicate token refreshes.
 */
async function getSession() {
  if (USE_MOCK_API) {
    return null
  }

  if (activeSignIn) {
    const generation = sessionGeneration
    const session = await activeSignIn

    assertCurrentGeneration(generation)

    return session
  }

  const generation = sessionGeneration

  if (
    activeSessionRequest &&
    activeSessionRequest.generation === generation
  ) {
    return activeSessionRequest.promise
  }

  const pool = getUserPool()
  const cognitoUser = pool.getCurrentUser()

  if (!cognitoUser) {
    return null
  }

  const request = Promise.resolve()
    .then(() => {
      assertCurrentGeneration(generation)

      return new Promise((resolve, reject) => {
        cognitoUser.getSession((error, session) => {
          try {
            assertCurrentGeneration(generation)

            if (error) {
              reject(normalizeAuthError(error))
              return
            }

            resolve(createSessionData(session))
          } catch (sessionError) {
            reject(normalizeAuthError(sessionError))
          }
        })
      })
    })
    .catch((error) => {
      throw normalizeAuthError(error)
    })
    .finally(() => {
      if (
        activeSessionRequest?.promise === request
      ) {
        activeSessionRequest = null
      }
    })

  activeSessionRequest = {
    generation,
    promise: request,
  }

  return request
}

/*
 * Retrieve the current access token.
 * Never use the ID token for protected API calls.
 */
async function getAccessToken() {
  if (USE_MOCK_API) {
    return null
  }

  const generation = sessionGeneration

  const session = await getSession()

  assertCurrentGeneration(generation)

  if (!session?.accessToken) {
    throw new AuthError(
      'Please sign in to continue.',
      'AUTH_REQUIRED'
    )
  }

  return session.accessToken
}

/*
 * Clear locally stored Cognito credentials.
 *
 * Invalidate the previous generation before
 * clearing storage so outstanding SDK callbacks
 * cannot restore the previous credentials.
 */
function signOut() {
  if (USE_MOCK_API || !isConfigured()) {
    return
  }

  const generation = advanceSessionGeneration()

  activeSignIn = null

  try {
    createGuardedStorage(generation).clear()
  } catch (error) {
    throw normalizeAuthError(error)
  }
}

const authService = {
  isMockMode,
  isConfigured,
  getSessionGeneration,
  signUp,
  confirmSignUp,
  resendConfirmationCode,
  signIn,
  getSession,
  getAccessToken,
  signOut,
}

export default authService
