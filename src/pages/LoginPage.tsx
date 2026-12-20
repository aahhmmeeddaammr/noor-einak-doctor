import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, ChevronRight, Loader2, Mail, Fingerprint } from 'lucide-react';
import { useState } from 'react';
import { useLogin } from '@/features/auth/hooks';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useUIStore } from '@/stores/uiStore';
import { LOGIN_COPY, PRIVACY_POLICY_URL, TERMS_URL } from '@/lib/loginCopy';
import PartnerLogos from '@/components/shared/PartnerLogos';

const makeSchema = (emailRequired: string, passwordRequired: string) =>
  z.object({
    identifier: z.string().min(1, emailRequired),
    password: z.string().min(1, passwordRequired),
  });

type LoginForm = { identifier: string; password: string };

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const loginMutation = useLogin();
  const lang = useUIStore((st) => st.lang);
  const t = LOGIN_COPY[lang];
  const rtl = lang === 'ar';

  const { register, handleSubmit, formState: { errors } } = useForm<LoginForm>({
    resolver: zodResolver(makeSchema(t.emailRequired, t.passwordRequired)),
  });

  const onSubmit = (data: LoginForm) => {
    loginMutation.mutate(data);
  };

  return (
    <div className="animate-fadeIn space-y-10" dir={rtl ? 'rtl' : 'ltr'}>
      <div className="space-y-3">
        <h2 className="text-3xl font-black tracking-tighter text-[#020617] dark:text-white">{t.welcome}</h2>
        <p className="text-slate-500 dark:text-slate-400 font-medium leading-relaxed">{t.welcomeSub}</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="space-y-4">
          {/* identifier */}
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 dark:text-slate-500">
              {t.emailLabel}
            </label>
            <div className="relative group/input">
              <Mail className="absolute start-4 top-1/2 -translate-y-1/2 text-slate-300 dark:text-slate-600 group-focus-within/input:text-[#3e4998] transition-colors" size={20} />
              <Input
                {...register('identifier')}
                type="text"
                placeholder={t.emailPlaceholder}
                className="h-14 ps-12 bg-slate-50/50 dark:bg-white/5 border-slate-200 dark:border-white/10 rounded-2xl text-base font-bold focus:ring-4 focus:ring-[#3e4998]/10 transition-all placeholder:text-slate-300 dark:placeholder:text-slate-400"
              />
            </div>
            {errors.identifier && (
              <p className="text-rose-500 text-xs font-bold mt-1 px-2">{errors.identifier.message}</p>
            )}
          </div>

          {/* Password */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 dark:text-slate-500">
                {t.passwordLabel}
              </label>
              <Link to="/forgot-password" className="text-[10px] font-bold uppercase tracking-widest text-[#3e4998] dark:text-blue-400 hover:opacity-80 transition-opacity">
                {t.forgot}
              </Link>
            </div>
            <div className="relative group/input">
              <Fingerprint className="absolute start-4 top-1/2 -translate-y-1/2 text-slate-300 dark:text-slate-600 group-focus-within/input:text-[#3e4998] transition-colors" size={20} />
              <Input
                {...register('password')}
                type={showPassword ? 'text' : 'password'}
                placeholder={t.passwordPlaceholder}
                className="h-12 sm:h-14 ps-12 pe-12 bg-slate-50/50 dark:bg-white/5 border-slate-200 dark:border-white/10 rounded-2xl text-base font-bold focus:ring-4 focus:ring-[#3e4998]/10 transition-all placeholder:text-slate-300 dark:placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute end-4 top-1/2 -translate-y-1/2 text-slate-300 dark:text-slate-600 hover:text-[#3e4998] transition-colors dark:hover:text-primary-300"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
            {errors.password && (
              <p className="text-rose-500 text-xs font-bold mt-1 px-2">{errors.password.message}</p>
            )}
          </div>
        </div>

        {/* Submit */}
        <Button
          type="submit"
          disabled={loginMutation.isPending}
          className="w-full h-14 bg-[#020617] dark:bg-[#3e4998] hover:bg-slate-900 dark:hover:bg-primary-600 text-white rounded-2xl font-black text-lg tracking-tight shadow-xl shadow-[#3e4998]/10 transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-3 disabled:opacity-50"
        >
          {loginMutation.isPending ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <>
              <span>{t.signIn}</span>
              <ChevronRight size={20} className={rtl ? 'rotate-180' : ''} />
            </>
          )}
        </Button>
      </form>

      <div className="pt-8 border-t border-slate-100 dark:border-white/5 text-center px-4 sm:px-6 lg:px-8">
        <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">
          {t.newHere}{' '}
          <Link to="/register" className="text-[#3e4998] dark:text-blue-400 font-black">
            {t.createAccount}
          </Link>
        </p>
      </div>

      <div className="flex items-center justify-center gap-3 text-xs font-bold text-[#3e4998] dark:text-blue-400">
        <a href={PRIVACY_POLICY_URL} target="_blank" rel="noopener noreferrer" className="hover:underline">{t.privacy}</a>
        <span className="text-slate-300">•</span>
        <a href={TERMS_URL} target="_blank" rel="noopener noreferrer" className="hover:underline">{t.terms}</a>
      </div>

      {/* The desktop brand panel already shows the logos */}
      <div className="lg:hidden pt-2">
        <PartnerLogos caption={t.supervision} />
      </div>
    </div>
  );
}
