const EN = {
  portal: 'Doctor Portal',
  brand: 'Noor Einak',
  tagline: 'Empowering Your Practice. Enhancing Glaucoma Care.',
  description:
    'An integrated digital platform to streamline clinical practice, manage electronic medical records, monitor disease progression, and enhance patient treatment adherence.',
  welcome: 'Welcome Back, Doctor',
  welcomeSub: 'Sign in to access your patients and their records.',
  emailLabel: 'Email Address',
  emailPlaceholder: 'Enter your email address',
  passwordLabel: 'Password',
  passwordPlaceholder: 'Enter your password',
  signIn: 'Sign In',
  forgot: 'Forgot password?',
  newHere: 'New here?',
  createAccount: 'Create account',
  privacy: 'Privacy Policy',
  terms: 'Terms',
  supervision:
    'Under the scientific supervision of the Egyptian Ophthalmological Society, the Egyptian Society for the Glaucomas, and the Arab Eye Academy.',
  emailRequired: 'Email address is required',
  passwordRequired: 'Password is required',
  invalidCredentials: 'Invalid credentials. Please try again.',
};

const AR: typeof EN = {
  portal: 'بوابة الأطباء',
  brand: 'نور عينيك',
  tagline: 'ممارسة طبية أكثر كفاءة. رعاية أفضل لمرضى الجلوكوما.',
  description:
    'منصة رقمية متكاملة لتطوير الممارسة الطبية، وإدارة السجلات الطبية الإلكترونية، ومتابعة تطور المرض، وتعزيز التزام المرضى بالخطة العلاجية.',
  welcome: 'مرحبًا بك دكتور',
  welcomeSub: 'سجّل دخولك للوصول إلى مرضاك وسجلاتهم.',
  emailLabel: 'البريد الإلكتروني',
  emailPlaceholder: 'أدخل بريدك الإلكتروني',
  passwordLabel: 'كلمة المرور',
  passwordPlaceholder: 'أدخل كلمة المرور',
  signIn: 'تسجيل الدخول',
  forgot: 'نسيت كلمة المرور؟',
  newHere: 'مستخدم جديد؟',
  createAccount: 'إنشاء حساب',
  privacy: 'سياسة الخصوصية',
  terms: 'شروط الاستخدام',
  supervision:
    'تحت الإشراف العلمي للجمعية الرمدية المصرية، والجمعية المصرية لأمراض الجلوكوما، والأكاديمية العربية للعيون.',
  emailRequired: 'البريد الإلكتروني مطلوب',
  passwordRequired: 'كلمة المرور مطلوبة',
  invalidCredentials: 'بيانات الدخول غير صحيحة. حاول مرة أخرى.',
};

export type Lang = 'en' | 'ar';
export const LOGIN_COPY: Record<Lang, typeof EN> = { en: EN, ar: AR };


export const PRIVACY_POLICY_URL = 'https://api.nooreinak.com/privacy.html';
export const TERMS_URL = 'https://api.nooreinak.com/terms.html';
