// Single source for auth hooks; sessions use HTTP-only cookies set by the API.
export { useLogin, useRegister, useForgotPassword, useResetPassword, useVerifyEmail, useLogout } from '@/features/auth/hooks/use-auth';
