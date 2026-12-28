import { authStyles } from '@/components/layout/authStyles';
import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, RefreshCw } from 'lucide-react';
import { completePasswordReset, parseProblemDetails, requestPasswordReset, verifyPasswordReset } from '@/api/auth';
import { AlertBanner, Button, Form, Input, PasswordInput } from '@/components/shared';
import { validateConfirmPassword, validateEmail, validatePasswordPolicy } from '@/utils/validation';
import { deleteOtpDigit, fillOtpDigits } from '@/utils/otp';

const emptyDigits = () => Array<string>(6).fill('');

export const ForgotPasswordPage: React.FC = () => {
  const [step, setStep] = useState<'email' | 'otp' | 'password' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState(emptyDigits);
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resentNotice, setResendNotice] = useState(false);
  const [loading, setLoading] = useState(false);
  const [expiryMinutes, setExpiryMinutes] = useState<number>();
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const code = digits.join('');
  const remainingSeconds = Math.max(0, Math.ceil((resendAt - now) / 1000));

  useEffect(() => {
    if (step === 'otp') inputRefs.current[0]?.focus();
  }, [step]);

  useEffect(() => {
    if (step !== 'otp' || remainingSeconds === 0) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [step, remainingSeconds > 0]);

  const send = async (isResend = false) => {
    const validation = validateEmail(email);
    if (validation) { setError(validation); return; }
    setLoading(true); setError(null); setResendNotice(false);
    try {
      const policy = await requestPasswordReset(email.trim());
      const requestedAt = Date.now();
      setExpiryMinutes(policy.expiryMinutes);
      setNow(requestedAt);
      setResendAt(requestedAt + (policy.resendSeconds ?? 0) * 1000);
      setStep('otp');
      if (isResend) {
        setDigits(emptyDigits());
        setResendNotice(true);
        inputRefs.current[0]?.focus();
      }
    } catch (err) { setError(parseProblemDetails(err).title || 'Không thể gửi yêu cầu. Vui lòng thử lại.'); }
    finally { setLoading(false); }
  };

  const fillDigits = (value: string, index: number) => {
    const result = fillOtpDigits(digits, value, index);
    if (!result) return;
    setDigits(result.digits);
    setError(null);
    inputRefs.current[result.focusIndex]?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (event.key === 'Backspace') {
      event.preventDefault();
      const result = deleteOtpDigit(digits, index);
      setDigits(result.digits);
      inputRefs.current[result.focusIndex]?.focus();
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault(); inputRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowRight' && index < 5) {
      event.preventDefault(); inputRefs.current[index + 1]?.focus();
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    if (step === 'email') { await send(); return; }
    setError(null); setResendNotice(false);
    if (step === 'otp' && !/^\d{6}$/.test(code)) { setError('Vui lòng nhập mã gồm 6 chữ số.'); return; }
    if (step === 'password') {
      const validation = validatePasswordPolicy(password) || validateConfirmPassword(password, confirm);
      if (validation) { setError(validation); return; }
    }
    setLoading(true);
    try {
      if (step === 'otp') {
        const resetToken = await verifyPasswordReset(email.trim(), code);
        setToken(resetToken); setDigits(emptyDigits()); setStep('password');
      } else if (step === 'password') {
        await completePasswordReset(email.trim(), token, password);
        setToken(''); setPassword(''); setConfirm(''); setStep('done');
      }
    } catch (err) { setError(parseProblemDetails(err).title || 'Không thể hoàn tất yêu cầu. Vui lòng thử lại.'); }
    finally { setLoading(false); }
  };

  const title = { email: 'Quên mật khẩu', otp: 'Xác thực email', password: 'Tạo mật khẩu mới', done: 'Đặt lại mật khẩu thành công' }[step];
  return (
    <div>
      <div className={authStyles.eyebrow}>KHÔI PHỤC TÀI KHOẢN</div>
      <h1 className={authStyles.title}>{title}</h1>
      <p className={authStyles.description}>
        {step === 'email' && 'Nhập email tài khoản để nhận mã xác thực.'}
        {step === 'otp' && <>Nhập mã 6 số đã gửi đến <strong className="inline-block font-semibold text-text-secondary">{email.trim()}</strong>.</>}
        {step === 'password' && 'Nhập mật khẩu mới và xác nhận lại để hoàn tất.'}
        {step === 'done' && 'Bạn có thể đăng nhập bằng mật khẩu mới.'}
      </p>
      {error && <div className="mb-[1.35rem]"><AlertBanner variant="error" title="Không thể thực hiện" description={error} onClose={() => setError(null)} /></div>}
      {step !== 'done' && <Form className={authStyles.form} onSubmit={submit} loading={loading} disabled={loading}>
        {step === 'email' && <Input label="Địa chỉ email" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" placeholder="ban@example.com" required />}
        {step === 'otp' && <div>
          <div className="mb-[.65rem] flex items-center justify-between text-[.72rem] font-semibold text-text-secondary">
            <span id="reset-otp-label">Mã xác thực</span>
            {expiryMinutes && <span className="font-medium text-brand-subtle">Hiệu lực {expiryMinutes} phút</span>}
          </div>
          <div className={`${authStyles.otpGrid} !m-0 !w-full !max-w-none !gap-[clamp(.35rem,1.1vw,.6rem)] !p-0`} role="group" aria-labelledby="reset-otp-label" onPaste={event => {
            event.preventDefault();
            const index = inputRefs.current.findIndex(input => input === document.activeElement);
            fillDigits(event.clipboardData.getData('text'), Math.max(0, index));
          }}>
            {digits.map((digit, index) => <input
              key={index}
              ref={element => { inputRefs.current[index] = element; }}
              className={`${authStyles.otpInput} !h-[3.35rem] !rounded-[10px] !font-sans !text-xl ${digit ? authStyles.otpFilled : ''}`}
              type="text" inputMode="numeric" autoComplete={index === 0 ? 'one-time-code' : 'off'}
              maxLength={1} value={digit} disabled={loading} aria-label={`Chữ số ${index + 1} trong 6`}
              onFocus={event => event.currentTarget.select()}
              onChange={event => {
                setResendNotice(false);
                if (!event.target.value) setDigits(current => current.map((item, i) => i === index ? '' : item));
                else fillDigits(event.target.value, index);
              }}
              onKeyDown={event => handleKeyDown(event, index)}
            />)}
          </div>
        </div>}
        {step === 'password' && <>
          <PasswordInput label="Mật khẩu mới" value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" required />
          <PasswordInput label="Xác nhận mật khẩu mới" value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="new-password" required />
        </>}
        <Button type="submit" className="w-full !min-h-12 !rounded-[10px]" loading={loading} disabled={loading || (step === 'otp' && code.length !== 6)} endIcon={<ArrowRight size={16} aria-hidden="true" />}>
          {step === 'email' ? 'Gửi mã xác thực' : step === 'otp' ? 'Xác thực mã' : 'Đặt lại mật khẩu'}
        </Button>
      </Form>}
      {step === 'otp' && <div className="mt-4 flex flex-col items-center gap-2 text-[.75rem]">
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <button className={`
            inline-flex cursor-pointer items-center justify-center gap-[.35rem] rounded-[4px] border-0 bg-transparent
            p-0 font-semibold text-brand-highlight hover:enabled:text-brand-highlight-deep hover:enabled:underline
            focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-brand-highlight
            disabled:cursor-default disabled:text-brand-subtle
          `} type="button" disabled={loading || remainingSeconds > 0} onClick={() => void send(true)}>
            <RefreshCw size={14} aria-hidden="true" />
            {remainingSeconds > 0 ? `Gửi lại mã (${remainingSeconds}s)` : 'Gửi lại mã'}
          </button>
          <span className="text-border" aria-hidden="true">·</span>
          <button type="button" className={`
            inline-flex cursor-pointer items-center justify-center rounded-[4px] border-0 bg-transparent
            p-0 font-semibold text-brand-muted hover:enabled:text-brand-highlight-deep hover:enabled:underline
            focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-brand-highlight
            disabled:cursor-default disabled:text-brand-subtle
          `} disabled={loading} onClick={() => { setStep('email'); setDigits(emptyDigits()); setError(null); setResendNotice(false); }}>Đổi email</button>
        </div>
        {resentNotice && <p className="text-[.72rem] text-state-success">Đã gửi lại mã mới. Vui lòng kiểm tra hộp thư.</p>}
      </div>}
      {step === 'password' && error && <div className="mt-4 text-center"><button type="button" className={`
        inline-flex cursor-pointer items-center justify-center gap-[.35rem] rounded-[4px] border-0 bg-transparent
        p-0 text-[.72rem] font-bold text-brand-highlight hover:text-brand-highlight-deep hover:underline focus-visible:outline-2
        focus-visible:outline-offset-[3px] focus-visible:outline-brand-highlight
      `} onClick={() => { setToken(''); setStep('email'); setError(null); }}>Bắt đầu lại</button></div>}
      {step === 'done' && <div className="flex items-center gap-[.55rem] rounded-[10px] bg-state-success-soft p-[.85rem] text-xs text-state-success"><CheckCircle2 size={18} aria-hidden="true" /> Mật khẩu mới đã sẵn sàng sử dụng.</div>}
      <div className={authStyles.footer}><Link className="inline-flex items-center justify-center gap-[.4rem]" to="/login"><ArrowLeft size={15} aria-hidden="true" /> Quay lại đăng nhập</Link></div>
    </div>
  );
};
