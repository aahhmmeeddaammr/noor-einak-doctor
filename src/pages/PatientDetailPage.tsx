import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useStartConversation } from '@/features/messaging/hooks';
import {
  FileText, MessageSquare, Plus, ChevronRight,
  ShieldAlert, Mail, Phone, Calendar, Zap, Clock,
  Eye, ClipboardCheck, LayoutDashboard, Pill, Activity, Bell, ExternalLink, Loader2,
  TrendingUp, Table as TableIcon, Filter, Info, ArrowUpRight, ArrowDownRight,
  Upload, CheckCircle2, Trash2, Microscope, Printer,
} from 'lucide-react';
import { printPrescription } from '@/lib/prescriptionPrinter';
import {
  usePatientDetail,
  useTogglePermission,
  usePatientReminders,
  useUpdateMedicalInfo,
} from '@/features/patients/hooks';
import { useUploadTestForPatient } from '@/features/tests/hooks';
import { getInitials, formatDate, formatDateTime, formatTime, cn, getStatusColor } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/stores/authStore';
import toast from 'react-hot-toast';
import { Switch } from '@/components/ui/Switch';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, LineChart, Line, ReferenceLine
} from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';
import dayjs from 'dayjs';
import { getIopAverage, getIopReadings } from '@/lib/iop';
import { PatientTestTab } from '@/components/patients/PatientTestTab';
import { TEST_TABS } from '@/lib/testEntries';

const tabs = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'IOP Tracking', icon: TrendingUp },
  ...TEST_TABS.map((t) => ({ label: t.label, icon: t.icon })),
  { label: 'Prescriptions', icon: Pill },
  { label: 'Tests & Medical Records', icon: Activity },
  { label: 'Medication Reminders', icon: Bell }
];

const TEST_TYPES = [
  { en: 'Tonometry', ar: 'قياس ضغط العين', key: 'tonometry', dbValue: 'Intraocular Pressure', inputHint: 'Numbers' },
  { en: 'Fundoscopy Test', ar: 'اختبار قاع العين', key: 'fundoscopy', dbValue: 'Fundus Photography', inputHint: 'PDF or image' },
  { en: 'Perimetry Test', ar: 'قياس المجال البصري', key: 'perimetry', dbValue: 'Visual Field Test', inputHint: 'PDF or image' },
  { en: 'OCT Test', ar: 'التصوير المقطعي البصري التوافقي', key: 'oct', dbValue: 'OCT Scan', inputHint: 'PDF or image' },
  { en: 'Vision Test', ar: 'اختبار النظر', key: 'vision', dbValue: 'Visual Acuity', inputHint: 'PDF or image' },
  { en: 'Pachymetry Test', ar: 'قياس سُمك القرنية', key: 'pachymetry', dbValue: 'Pachymetry Test', inputHint: 'Numbers' },
] as const;

const EYE_OPTIONS = [
  { id: 'Left', label: 'Left Eye' },
  { id: 'Right', label: 'Right Eye' },
  { id: 'Both', label: 'Both Eyes' },
] as const;

export default function PatientDetailPage() {
  const { patientId } = useParams();
  const user = useAuthStore((s) => s.user);
  const { data, isLoading, isFetching, refetch } = usePatientDetail(patientId!);
  const patient = (data as any)?.data;
  const navigate = useNavigate();
  const startConversation = useStartConversation();
  const patientUserId = patient?.user?._id || patient?.user?.id
    || (typeof patient?.userId === 'string' ? patient.userId : patient?.userId?._id || patient?.userId?.id);

  const handleOpenChat = () => {
    if (!patientUserId || startConversation.isPending) return;
    startConversation.mutate(patientUserId, {
      onSuccess: (response) => {
        const conversation = (response as any)?.data;
        const conversationId = conversation?._id || conversation?.id;
        if (conversationId) navigate(`/messaging/${conversationId}`);
        else toast.error('Unable to open this patient\'s chat. Please try again.');
      },
      onError: (error: any) => {
        toast.error(error?.error?.message || error?.message || 'Unable to open this patient\'s chat. Please try again.');
      },
    });
  };
  const [reminderPage, setReminderPage] = useState(1);
  const [allReminders, setAllReminders] = useState<any[]>([]);
  const [selectedRx, setSelectedRx] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('Overview');
  const tabsRef = useRef<HTMLDivElement>(null);
  const [selectedTestType, setSelectedTestType] = useState<(typeof TEST_TYPES)[number] | null>(TEST_TYPES[0]);
  const [selectedEye, setSelectedEye] = useState<'Left' | 'Right' | 'Both'>('Both');
  const [recordDate, setRecordDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [recordDescription, setRecordDescription] = useState('');
  const [recordDoctorNotes, setRecordDoctorNotes] = useState('');
  const [recordFile, setRecordFile] = useState<File | null>(null);
  const [recordFilePreview, setRecordFilePreview] = useState('');
  const [recordIopOD, setRecordIopOD] = useState('');
  const [recordIopOS, setRecordIopOS] = useState('');
  const [recordCctOD, setRecordCctOD] = useState('');
  const [recordCctOS, setRecordCctOS] = useState('');
  const [isUploadingRecord, setIsUploadingRecord] = useState(false);
  const documentInputRef = useRef<HTMLInputElement>(null);

  const { data: remindersData, isLoading: isLoadingReminders } = usePatientReminders(patientId!, {
    page: reminderPage,
    limit: 10
  });

  const [allergies, setAllergies] = useState('');
  const [medicalNotes, setMedicalNotes] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [iopEyeFilter, setIopEyeFilter] = useState<'both' | 'od' | 'os'>('both');
  const [iopTimeFilter, setIopTimeFilter] = useState<'week' | 'month' | 'three_months' | 'all'>('all');
  const updateMutation = useUpdateMedicalInfo();
  const uploadTestMutation = useUploadTestForPatient();

  useEffect(() => {
    if (patient) {
      setAllergies(patient.allergies || '');
      setMedicalNotes(patient.medicalNotes || '');
    }
  }, [patient]);

  const handleUpdateProfile = () => {
    if (!isEditing) {
      setIsEditing(true);
      return;
    }

    updateMutation.mutate({
      id: patientId!,
      data: { allergies, medicalNotes }
    }, {
      onSuccess: () => {
        setIsEditing(false);
      }
    });
  };

  useEffect(() => {
    if (!recordFile) {
      setRecordFilePreview('');
      return;
    }

    const nextPreview = URL.createObjectURL(recordFile);
    setRecordFilePreview(nextPreview);

    return () => {
      URL.revokeObjectURL(nextPreview);
    };
  }, [recordFile]);

  const isIopRecord = selectedTestType?.dbValue === 'Intraocular Pressure';
  const isCctRecord = selectedTestType?.dbValue === 'Pachymetry Test';

  const resetRecordComposer = () => {
    setSelectedTestType(TEST_TYPES[0]);
    setSelectedEye('Both');
    setRecordDate(dayjs().format('YYYY-MM-DD'));
    setRecordDescription('');
    setRecordDoctorNotes('');
    setRecordFile(null);
    setRecordIopOD('');
    setRecordIopOS('');
    setRecordCctOD('');
    setRecordCctOS('');

    if (documentInputRef.current) documentInputRef.current.value = '';
  };

  const openAddTest = (dbValue: string) => {
    const type = TEST_TYPES.find((t) => t.dbValue === dbValue);
    if (type) {
      setSelectedTestType(type);
      setRecordCctOD('');
      setRecordCctOS('');
    }
    setActiveTab('Tests & Medical Records');
    requestAnimationFrame(() => tabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const handleRecordFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Browsers/OS often report PDFs with an empty or generic type (e.g. on Windows or
    // when a PDF viewer is not registered), so fall back to the file extension.
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const extMime: Record<string, string> = {
      pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
      webp: 'image/webp', heic: 'image/heic', heif: 'image/heif',
    };
    const generic = !file.type || file.type === 'application/octet-stream' || file.type === 'binary/octet-stream';
    const resolvedType = generic ? (extMime[ext] || file.type) : file.type;
    const isAccepted = resolvedType.startsWith('image/') || resolvedType === 'application/pdf';
    if (!isAccepted) {
      toast.error('Please upload a PDF or image file');
      event.target.value = '';
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      toast.error('File is too large. Choose a file under 100 MB.');
      event.target.value = '';
      return;
    }

    // Re-wrap so the request carries the correct content type for the server.
    setRecordFile(resolvedType === file.type ? file : new File([file], file.name, { type: resolvedType, lastModified: file.lastModified }));
  };

  const clearRecordFile = () => {
    setRecordFile(null);
    if (documentInputRef.current) documentInputRef.current.value = '';
  };

  const handleMedicalRecordSubmit = async () => {
    if (!patientId) return;
    if (!selectedTestType) {
      toast.error('Select the analysis type first');
      return;
    }

    if (!recordDate) {
      toast.error('Add the analysis date');
      return;
    }

    if (isIopRecord) {
      const needsRight = selectedEye === 'Right' || selectedEye === 'Both';
      const needsLeft = selectedEye === 'Left' || selectedEye === 'Both';

      if ((needsRight && !recordIopOD) || (needsLeft && !recordIopOS)) {
        toast.error('Enter the required IOP readings for the selected eye');
        return;
      }
      if ((needsRight && (!Number.isFinite(Number(recordIopOD)) || Number(recordIopOD) <= 0)) ||
          (needsLeft && (!Number.isFinite(Number(recordIopOS)) || Number(recordIopOS) <= 0))) {
        toast.error('Enter valid IOP readings greater than zero');
        return;
      }
    }

    if (isCctRecord) {
      const needsRight = selectedEye === 'Right' || selectedEye === 'Both';
      const needsLeft = selectedEye === 'Left' || selectedEye === 'Both';
      if ((needsRight && (!recordCctOD || !Number.isFinite(Number(recordCctOD)) || Number(recordCctOD) <= 0)) ||
          (needsLeft && (!recordCctOS || !Number.isFinite(Number(recordCctOS)) || Number(recordCctOS) <= 0))) {
        toast.error('Enter corneal thickness in µm for the selected eye');
        return;
      }
    }

    if (!isIopRecord && !isCctRecord && !recordFile) {
      toast.error('Attach a PDF or image for this test');
      return;
    }

    setIsUploadingRecord(true);
    try {
      const formData = new FormData();
      formData.append('titleAr', selectedTestType.ar);
      formData.append('titleEn', selectedTestType.en);
      formData.append('testType', selectedTestType.dbValue);
      formData.append('testDate', recordDate);
      formData.append('eye', selectedEye);
      if (recordDescription.trim()) formData.append('description', recordDescription.trim());
      if (recordDoctorNotes.trim()) formData.append('doctorNotes', recordDoctorNotes.trim());
      if (isIopRecord && selectedEye !== 'Left' && recordIopOD) formData.append('iopOD', recordIopOD);
      if (isIopRecord && selectedEye !== 'Right' && recordIopOS) formData.append('iopOS', recordIopOS);
      if (isCctRecord && selectedEye !== 'Left') formData.append('cctOD', recordCctOD);
      if (isCctRecord && selectedEye !== 'Right') formData.append('cctOS', recordCctOS);
      if (recordFile) formData.append('file', recordFile);

      await uploadTestMutation.mutateAsync({ patientId, data: formData });

      resetRecordComposer();
    } catch (error) {
      console.error('Failed to upload doctor analysis:', error);
    } finally {
      setIsUploadingRecord(false);
    }
  };

  // Append new reminders to the list
  useEffect(() => {
    if (remindersData?.data) {
      setAllReminders((prev: any[]) => {
        const existingIds = new Set(prev.map((r: any) => r._id));
        const newItems = remindersData.data.filter((r: any) => !existingIds.has(r._id));
        return [...prev, ...newItems];
      });
    }
  }, [remindersData]);

  const iopRecords = getIopReadings(patient?.medicalRecords || [], patient?.medicalTests || []);
  const filteredIopRecords = iopRecords.filter((r) => {
    if (iopTimeFilter === 'all') return true;
    const itemDay = dayjs(r.date);
    const days = iopTimeFilter === 'week' ? 7 : iopTimeFilter === 'month' ? 30 : 90;
    const firstDay = dayjs().startOf('day').subtract(days - 1, 'days');
    return !itemDay.isBefore(firstDay) && !itemDay.isAfter(dayjs().endOf('day'));
  });
  const visibleIopRecords = filteredIopRecords.filter((r) =>
    iopEyeFilter === 'both' || r[iopEyeFilter] !== null
  );
  const latestODReading = [...filteredIopRecords].reverse().find((r) => r.od !== null);
  const latestOSReading = [...filteredIopRecords].reverse().find((r) => r.os !== null);
  const latestOD = latestODReading?.od ?? null;
  const latestOS = latestOSReading?.os ?? null;
  const approvedIopRecords = filteredIopRecords.filter((r) => !r.isPending);
  const avgOD = getIopAverage(approvedIopRecords, 'od');
  const avgOS = getIopAverage(approvedIopRecords, 'os');

  // Sort collections by date
  const sortedRecords = [...(patient?.medicalRecords || [])].sort(
    (a, b) => new Date(b.testDate || b.createdAt).getTime() - new Date(a.testDate || a.createdAt).getTime()
  );
  const submittedTests = [...(patient?.medicalTests || [])]
    .filter((test: any) => test.status && test.status !== 'approved')
    .sort((a: any, b: any) => new Date(b.testDate || b.createdAt).getTime() - new Date(a.testDate || a.createdAt).getTime());
  const isRecordSubmitting = isUploadingRecord || uploadTestMutation.isPending;
  const isRecordImage = recordFile?.type?.startsWith('image/');

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="w-full h-48 bg-gray-200 rounded-3xl dark:bg-slate-700" />
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-white dark:bg-slate-900 p-4 sm:p-6 lg:p-8 text-center space-y-4 dark:border-rose-500/30">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Patient data could not be loaded</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">Please check your connection and try again. If this continues, confirm that this patient is assigned to your account.</p>
        <Button onClick={() => void refetch()} disabled={isFetching}>{isFetching ? 'Retrying...' : 'Retry'}</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Refined Patient Hero */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-[2.5rem] p-7 shadow-xl shadow-slate-200/20 dark:shadow-none relative overflow-hidden group">
        {/* Subtle Background Glow */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -mr-20 -mt-20 group-hover:bg-primary/10 transition-colors duration-1000" />

        <div className="relative z-10 flex flex-col md:flex-row items-center gap-4 sm:gap-6 lg:gap-8">
          {/* Avatar Section */}
          <div className="shrink-0">
            <div className="w-24 h-24 rounded-3xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-primary-600 font-bold text-3xl shadow-inner border border-slate-100 dark:border-slate-700 transition-transform duration-500 group-hover:rotate-3 dark:text-primary-400">
              {patient?.user?.avatarUrl ? (
                <img src={patient.user.avatarUrl} alt="" className="w-full h-full rounded-3xl object-cover" />
              ) : (
                getInitials(patient?.user?.name)
              )}
            </div>
          </div>

          {/* Info Section */}
          <div className="flex-1 text-center md:text-left space-y-3">
            <div>
              <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white leading-none mb-2">
                {patient?.user?.name}
              </h1>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-5 gap-y-1.5">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-semibold text-xs transition-colors hover:text-primary-500 dark:hover:text-primary-300">
                  <Mail size={14} className="opacity-70" />
                  <span>{patient?.user?.email}</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-semibold text-xs transition-colors hover:text-primary-500 dark:hover:text-primary-300">
                  <Phone size={14} className="opacity-70" />
                  <span>{patient?.user?.phone}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              {patient?.eyeConditions?.map((tag: any) => (
                <span key={tag} className="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-lg text-[10px] font-black tracking-wide border border-slate-200/50 dark:border-slate-700/50">
                  {tag}
                </span>
              ))}
              <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 rounded-lg text-[10px] font-black border border-emerald-100/50 dark:border-emerald-900/50">
                <Calendar size={12} className="opacity-80" />
                <span>Registered {formatDate(patient?.createdAt)}</span>
              </div>
            </div>
          </div>

          {/* Actions Section */}
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <Button
              type="button"
              onClick={() => {
                setActiveTab('Tests & Medical Records');
                requestAnimationFrame(() => tabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
              }}
              className="h-12 px-6 bg-primary text-white shadow-lg shadow-primary/10 rounded-2xl font-bold gap-2 cursor-pointer"
            >
              <Microscope size={18} />
              <span>Add Patient Test</span>
            </Button>
            <Link 
              to={user?.doctor?.verificationStatus === 'verified' ? `/prescriptions/create/${patientId}` : '#'}
              className={cn(user?.doctor?.verificationStatus !== 'verified' && "cursor-not-allowed opacity-60")}
              onClick={(e) => {
                if (user?.doctor?.verificationStatus !== 'verified') {
                  e.preventDefault();
                  toast.error('Account verification required to issue prescriptions');
                }
              }}
            >
              <Button 
                disabled={user?.doctor?.verificationStatus !== 'verified'}
                className="h-12 px-7 bg-primary text-white shadow-lg shadow-primary/10 rounded-2xl font-bold gap-2 hover:scale-[1.02] cursor-pointer transition-all border-none"
              >
                <Plus size={18} strokeWidth={2.5} />
                <span>Issue Prescription</span>
              </Button>
            </Link>
            <Button
              variant="outline"
              onClick={handleOpenChat}
              disabled={!patientUserId || startConversation.isPending}
              isLoading={startConversation.isPending}
              className="h-12 px-6 gap-2 rounded-2xl font-bold text-slate-600 dark:text-slate-300 border-slate-200 cursor-pointer dark:border-slate-800 hover:bg-slate-50 transition-all dark:hover:bg-slate-800"
            >
              <MessageSquare size={18} />
              <span>Chat</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Tabs System */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <div ref={tabsRef} className="flex items-center justify-between scroll-mt-6 min-w-0">
          <TabsList className="bg-slate-100/50 dark:bg-slate-800/50 p-1 rounded-[1.25rem] w-full h-auto max-w-full justify-start gap-1 flex flex-nowrap overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex-wrap md:overflow-visible">
            {tabs.map((tab) => (
              <TabsTrigger
                key={tab.label}
                value={tab.label}
                onFocus={(e) => e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" })}
                className="flex items-center gap-2 rounded-xl px-3 lg:px-4 py-2.5 text-[13px] data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:shadow-lg shadow-primary/5 cursor-pointer font-bold transition-all data-[state=active]:text-primary dark:data-[state=active]:text-blue-400 shrink-0"
              >
                <tab.icon size={16} />
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="Overview" className="mt-0 space-y-6">
          {/* Top Row: Clinical Pulse Dashboard */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard icon={FileText} label="Medications" value={patient?.prescriptionCount ?? 0} color="text-primary-600 bg-primary/10 dark:text-primary-400" />
            <StatCard icon={ShieldAlert} label="Archival Records" value={patient?.medicalRecordCount ?? 0} color="text-amber-600 bg-amber-100/60 dark:text-amber-400 dark:bg-amber-500/20" />
            <StatCard icon={Clock} label="Past Doses" value={patient?.pastCount ?? 0} color="text-emerald-600 bg-emerald-100/60 dark:text-emerald-400 dark:bg-emerald-500/20" />
            <StatCard icon={Zap} label="Overall Adherence" value={typeof patient?.adherenceRate === 'number' ? `${patient.adherenceEstimated ? '≈' : ''}${Math.round(patient.adherenceRate * 100)}%` : 'N/A'} color="text-rose-600 bg-rose-100/60 dark:text-rose-400 dark:bg-rose-500/20" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-stretch">
            {/* Left Column: Documentation Workspace (2/3) */}
            <div className="lg:col-span-8 flex flex-col">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-4xl p-4 sm:p-6 lg:p-8 shadow-sm flex-1 flex flex-col">
                <div className="flex items-center gap-3 mb-5 sm:mb-8">
                  <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary dark:text-primary-300">
                    <FileText size={20} />
                  </div>
                  <div>
                    <h3 className="font-black text-slate-900 dark:text-white text-xs">Clinical Workspace</h3>
                    <p className="text-[10px] text-slate-400 font-bold">Documentation & Assessment</p>
                  </div>
                </div>

                <div className="space-y-6 flex-1 flex flex-col">
                  <div className="space-y-2.5">
                    <label className="flex items-center gap-2 text-[10px] font-black text-rose-500 pl-1">
                      <ShieldAlert size={12} />
                      Allergies & Contraindications
                    </label>
                    <textarea
                      value={allergies}
                      onChange={(e) => setAllergies(e.target.value)}
                      readOnly={!isEditing}
                      placeholder="None recorded..."
                      className={cn(
                        "w-full px-5 py-3 rounded-2xl border transition-all outline-none resize-none text-sm font-bold",
                        isEditing
                          ? "bg-white dark:bg-slate-900 border-rose-300 ring-4 ring-rose-500/5 text-slate-700 dark:text-slate-300"
                          : "bg-slate-50/50 dark:bg-slate-800/50 border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 cursor-default"
                      )}
                      rows={1}
                    />
                  </div>

                  <div className="space-y-2.5 flex-1 flex flex-col">
                    <label className="flex items-center gap-2 text-[10px] font-black text-slate-400 pl-1">
                      <Activity size={12} />
                      Medical Narrative
                    </label>
                    <textarea
                      value={medicalNotes}
                      onChange={(e) => setMedicalNotes(e.target.value)}
                      readOnly={!isEditing}
                      placeholder="Document clinical status..."
                      className={cn(
                        "w-full flex-1 px-5 py-4 rounded-2xl border transition-all outline-none resize-none text-sm font-bold",
                        isEditing
                          ? "bg-white dark:bg-slate-900 border-primary ring-4 ring-primary/5 text-slate-700 dark:text-slate-300"
                          : "bg-slate-50/50 dark:bg-slate-800/50 border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 cursor-default"
                      )}
                      rows={6}
                    />
                  </div>

                  <div className="flex justify-end gap-3 pt-4">
                    {isEditing && (
                      <button
                        onClick={() => setIsEditing(false)}
                        className="h-11 px-6 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-xl font-bold text-xs hover:bg-slate-200 transition-all cursor-pointer dark:hover:bg-slate-700"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      onClick={handleUpdateProfile}
                      disabled={updateMutation.isPending}
                      className={cn(
                        "h-11 px-6 rounded-xl font-bold text-xs transition-all gap-2.5 flex items-center justify-center cursor-pointer",
                        isEditing
                          ? "bg-primary text-white shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95"
                          : "bg-pharco-blue-royal text-white shadow-lg shadow-secondary/10 hover:scale-[1.02] active:scale-95"
                      )}
                    >
                      {updateMutation.isPending ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : isEditing ? (
                        <ClipboardCheck size={16} />
                      ) : (
                        <Zap size={16} className="text-white" />
                      )}
                      {updateMutation.isPending
                        ? 'Synchronizing...'
                        : isEditing
                          ? 'Commit Assessment'
                          : 'Edit Medical Profile'}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Context & Controls (1/3) */}
            <div className="lg:col-span-4 space-y-6">
              {/* Identity Baseline */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-4xl p-4 sm:p-6 lg:p-8 shadow-sm">
                <h3 className="font-black text-slate-900 dark:text-white mb-6 text-xs">Patient Context</h3>
                <div className="space-y-4">
                  <div className="flex justify-between items-center p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 shadow-inner border border-slate-100 dark:border-slate-800">
                    <span className="text-slate-400 text-[10px] font-bold">Date of Birth</span>
                    <span className="text-slate-900 dark:text-white text-sm font-black">{patient?.user?.dateOfBirth ? formatDate(patient.user.dateOfBirth) : 'N/A'}</span>
                  </div>
                  <div className="flex justify-between items-center p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 shadow-inner border border-slate-100 dark:border-slate-800">
                    <span className="text-slate-400 text-[10px] font-bold">Gender</span>
                    <span className="text-slate-900 dark:text-white text-sm font-black capitalize">{patient?.user?.gender || 'N/A'}</span>
                  </div>
                </div>
              </div>

              {/* System Permissions */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-4xl p-4 sm:p-6 lg:p-8 shadow-sm">
                <h3 className="font-black text-slate-900 dark:text-white text-sm">Patient app permissions</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-5">Choose what this patient can do in their app.</p>
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30">
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">Chat with you</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Allow this patient to send you messages.</p>
                    </div>
                    <PermissionToggle id={patientId!} type="chat" enabled={!!patient?.canChat} label="Chat with you" />
                  </div>
                  <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30">
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">Upload test results</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Allow this patient to add their own test files.</p>
                    </div>
                    <PermissionToggle id={patientId!} type="test" enabled={!!patient?.canUploadTests} label="Upload test results" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="Prescriptions">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-4xl p-4 sm:p-6 lg:p-8 shadow-sm">
            <div className="flex items-center justify-between mb-5 sm:mb-8">
              <h3 className="font-black text-slate-900 dark:text-white uppercase tracking-widest text-[10px]">Prescription History</h3>
              <span className="px-3 py-1 bg-indigo-50 dark:bg-indigo-950 text-[10px] font-black text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900 rounded-lg">
                {patient?.prescriptions?.length || 0} TOTAL CASES
              </span>
            </div>

            {patient?.prescriptions?.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {patient.prescriptions.map((rx: any) => (
                  <button
                    key={rx._id || rx.id}
                    onClick={() => setSelectedRx(rx)}
                    className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2.5rem] p-6 shadow-sm transition-all hover:shadow-2xl hover:shadow-slate-200/50 dark:hover:shadow-none hover:-translate-y-1 flex flex-col text-left"
                  >
                    <div className="flex items-center justify-between mb-5">
                      <div className="flex items-center gap-2 px-2.5 py-1 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-100 dark:border-slate-700">
                        <Calendar size={10} className="text-slate-400" strokeWidth={3} />
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-tight dark:text-slate-400">{formatDate(rx.createdAt)}</span>
                      </div>
                      {rx.medications?.[0]?.eyeSide && (
                        <span className="flex items-center gap-1 text-[9px] font-black text-pharco-orange bg-orange-50 dark:bg-orange-500/10 px-2 py-0.5 rounded-lg uppercase">
                          <Eye size={10} strokeWidth={3} />
                          {rx.medications[0].eyeSide}
                        </span>
                      )}
                    </div>

                    {/* Treatment Core Information */}
                    <div className="mb-6 flex-1">
                      <div className="mb-4">
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-2">Treatment Title</p>
                        <h4 className="text-lg font-black text-slate-900 dark:text-white leading-tight group-hover:text-primary transition-colors dark:group-hover:text-primary-300">
                          {rx.title || 'Untitled Treatment'}
                        </h4>
                      </div>

                      <div className="grid grid-cols-1 gap-3">
                        {rx.diagnosis && (
                          <div className="p-3 bg-indigo-50/50 dark:bg-indigo-500/5 rounded-2xl border border-indigo-100/50 dark:border-indigo-500/20">
                            <p className="text-[9px] font-black text-indigo-500 uppercase tracking-widest leading-none mb-1.5">Clinical Diagnosis</p>
                            <p className="text-[12px] font-bold text-slate-800 dark:text-slate-200 capitalize">
                              {rx.diagnosis}
                            </p>
                          </div>
                        )}

                        {rx.notes && (
                          <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800/50">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1.5">Additional Notes</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium italic leading-relaxed">
                              "{rx.notes}"
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-5 border-t border-slate-50 dark:border-slate-800 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                          <Pill size={12} strokeWidth={3} />
                        </div>
                        <span className="text-[10px] font-black text-slate-900 dark:text-white uppercase tracking-wider">{rx.medications?.length || 0} Meds</span>
                      </div>
                      <ChevronRight size={16} className="text-slate-300 group-hover:text-primary transition-transform group-hover:translate-x-1 dark:group-hover:text-primary-300" />
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="py-20 text-center space-y-4">
                <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto dark:bg-slate-800">
                  <FileText className="text-slate-300" size={24} />
                </div>
                <p className="text-slate-400 font-bold">No prescriptions recorded yet</p>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="Tests & Medical Records">
          <div className="space-y-6">
            <div className="space-y-6">
              {submittedTests.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-8 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">Submitted tests</h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">These tests are saved but are not approved medical records yet.</p>
                    </div>
                    <Link to="/tests" className="text-sm font-bold text-primary hover:underline dark:text-primary-300">Review tests</Link>
                  </div>
                  <div className="space-y-2">
                    {submittedTests.map((test: any) => (
                      <div key={test._id || test.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 dark:border-slate-800 p-3">
                        <div>
                          <p className="text-sm font-bold text-slate-900 dark:text-white">{test.testType || test.titleEn || 'Test'}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{formatDate(test.testDate || test.createdAt)} · {test.eye || 'Eye not specified'}</p>
                        </div>
                        <span className={cn('rounded-full px-3 py-1 text-xs font-bold', getStatusColor(test.status))}>
                          {test.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-8 shadow-sm">
                <div className="space-y-7">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 shrink-0 rounded-2xl bg-primary/10 text-primary flex items-center justify-center dark:text-primary-300">
                        <Microscope size={23} />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-slate-900 dark:text-white">Add patient test</h3>
                        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1" dir="rtl">إضافة تحليل للمريض</p>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">Choose a test, enter its details, and save it to this patient's record.</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
                      <CheckCircle2 size={15} /> Saved as approved
                    </span>
                  </div>

                  <section className="space-y-4" aria-labelledby="test-type-heading">
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 shrink-0 rounded-full bg-primary text-white text-sm font-bold flex items-center justify-center">1</span>
                      <div>
                        <h4 id="test-type-heading" className="text-base font-bold text-slate-900 dark:text-white">Choose the test</h4>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Select the type that matches the result you're recording.</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                      {TEST_TYPES.map((type) => (
                        <button
                          key={type.key}
                          type="button"
                          aria-pressed={selectedTestType?.key === type.key}
                          onClick={() => {
                            if (selectedTestType?.key !== type.key) {
                              setSelectedTestType(type);
                              setRecordCctOD('');
                              setRecordCctOS('');
                            }
                          }}
                          className={cn(
                            'min-h-20 p-3 rounded-2xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                            selectedTestType?.key === type.key
                              ? 'border-primary bg-primary/5 text-primary shadow-sm'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-primary/50 hover:bg-slate-50 dark:hover:bg-slate-800'
                          )}
                        >
                          <span className="block text-sm font-bold leading-snug">{type.en}</span>
                          <span className="block text-xs mt-1 opacity-75" dir="rtl">{type.ar}</span>
                          <span className="block text-[11px] font-semibold mt-2">{type.inputHint}</span>
                        </button>
                      ))}
                    </div>
                  </section>

                  <section className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-6" aria-labelledby="test-details-heading">
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 shrink-0 rounded-full bg-primary text-white text-sm font-bold flex items-center justify-center">2</span>
                      <div>
                        <h4 id="test-details-heading" className="text-base font-bold text-slate-900 dark:text-white">Add test details</h4>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Set the date and eye, then enter the results reported for this test.</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                      <div className="space-y-2">
                        <label htmlFor="patient-test-date" className="text-sm font-semibold text-slate-700 dark:text-slate-200">Test date</label>
                        <input
                          id="patient-test-date"
                          type="date"
                          value={recordDate}
                          onChange={(e) => setRecordDate(e.target.value)}
                          className="w-full h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        />
                      </div>
                      <div className="space-y-2">
                        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Eye examined</p>
                        <div className="grid grid-cols-3 gap-2">
                          {EYE_OPTIONS.map((option) => (
                            <button
                              key={option.id}
                              type="button"
                              aria-pressed={selectedEye === option.id}
                              onClick={() => setSelectedEye(option.id)}
                              className={cn(
                                'min-h-12 px-2 rounded-xl border text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                                selectedEye === option.id
                                  ? 'border-primary bg-primary text-white'
                                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-primary'
                              )}
                            >
                              {option.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {isIopRecord && (
                    <div className="rounded-2xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900 p-4 sm:p-5 space-y-3">
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Eye pressure readings <span className="text-rose-600 dark:text-rose-400">*</span> <span className="font-normal text-slate-500 dark:text-slate-400">(mmHg)</span></p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {(selectedEye === 'Right' || selectedEye === 'Both') && (
                        <div className="space-y-2">
                          <label htmlFor="iop-right" className="text-sm font-medium text-slate-700 dark:text-slate-200">Right eye (OD)</label>
                          <input
                            id="iop-right"
                            type="number"
                            min="1"
                            step="1"
                            value={recordIopOD}
                            onChange={(e) => setRecordIopOD(e.target.value)}
                            placeholder="Enter reading"
                            className="w-full h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          />
                        </div>
                      )}
                      {(selectedEye === 'Left' || selectedEye === 'Both') && (
                        <div className="space-y-2">
                          <label htmlFor="iop-left" className="text-sm font-medium text-slate-700 dark:text-slate-200">Left eye (OS)</label>
                          <input
                            id="iop-left"
                            type="number"
                            min="1"
                            step="1"
                            value={recordIopOS}
                            onChange={(e) => setRecordIopOS(e.target.value)}
                            placeholder="Enter reading"
                            className="w-full h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          />
                        </div>
                      )}
                      </div>
                    </div>
                    )}
                    {isCctRecord && (
                      <div className="rounded-2xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900 p-4 sm:p-5 space-y-3">
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Central corneal thickness <span className="text-rose-600 dark:text-rose-400">*</span> <span className="font-normal text-slate-500 dark:text-slate-400">(µm)</span></p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {(selectedEye === 'Right' || selectedEye === 'Both') && (
                            <div className="space-y-2">
                              <label htmlFor="cct-right" className="text-sm font-medium text-slate-700 dark:text-slate-200">Right eye (OD)</label>
                              <input id="cct-right" type="number" min="1" step="1" value={recordCctOD} onChange={(e) => setRecordCctOD(e.target.value)} placeholder="Enter thickness" className="w-full h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus-visible:ring-2 focus-visible:ring-primary" />
                            </div>
                          )}
                          {(selectedEye === 'Left' || selectedEye === 'Both') && (
                            <div className="space-y-2">
                              <label htmlFor="cct-left" className="text-sm font-medium text-slate-700 dark:text-slate-200">Left eye (OS)</label>
                              <input id="cct-left" type="number" min="1" step="1" value={recordCctOS} onChange={(e) => setRecordCctOS(e.target.value)} placeholder="Enter thickness" className="w-full h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus-visible:ring-2 focus-visible:ring-primary" />
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </section>

                  <section className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-6" aria-labelledby="test-supporting-heading">
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 shrink-0 rounded-full bg-primary text-white text-sm font-bold flex items-center justify-center">3</span>
                      <div>
                        <h4 id="test-supporting-heading" className="text-base font-bold text-slate-900 dark:text-white">Attach supporting information</h4>
                        <p className="text-sm text-slate-500 dark:text-slate-400">{isIopRecord || isCctRecord ? 'A file and notes are optional for numeric results.' : 'Attach the test report as a PDF or image. Notes are optional.'}</p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">File {!(isIopRecord || isCctRecord) && <span className="text-rose-600 dark:text-rose-400">*</span>} <span className="font-normal text-slate-500 dark:text-slate-400">(PDF or image)</span></p>

                      <input
                        ref={documentInputRef}
                        type="file"
                        accept="application/pdf,.pdf,image/*"
                        className="hidden"
                        onChange={handleRecordFileChange}
                      />
                      {recordFile ? (
                        <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4">
                          <div className="flex items-start gap-4">
                            <div className="w-24 h-24 rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center shrink-0">
                              {isRecordImage && recordFilePreview ? (
                                <img src={recordFilePreview} alt="Analysis preview" className="w-full h-full object-cover" />
                              ) : (
                                <div className="flex flex-col items-center gap-2 text-rose-500">
                                  <FileText size={28} />
                                  <span className="text-[9px] font-black uppercase">PDF</span>
                                </div>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className="text-sm font-black text-slate-900 dark:text-white truncate">{recordFile.name}</p>
                                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                                    {recordFile.type || 'Secured file'} • {(recordFile.size / 1024 / 1024).toFixed(2)} MB
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={clearRecordFile}
                                  aria-label="Remove attached file"
                                  className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-500 hover:border-rose-200 transition-colors flex items-center justify-center shrink-0 dark:text-slate-400 dark:hover:border-rose-500/30"
                                >
                                  <Trash2 size={16} />
                                </button>
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-3">Ready to upload with this test.</p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/30 p-4">
                          <div className="flex flex-wrap gap-3">
                            <button
                              type="button"
                              onClick={() => documentInputRef.current?.click()}
                              className="min-h-11 px-4 rounded-xl bg-primary text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-primary/90"
                            >
                              <Upload size={16} />
                              Upload PDF or Image
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <label htmlFor="test-summary" className="text-sm font-semibold text-slate-700 dark:text-slate-200">Summary</label>
                      <textarea
                        id="test-summary"
                        value={recordDescription}
                        onChange={(e) => setRecordDescription(e.target.value)}
                        rows={3}
                        placeholder="Briefly describe the result or follow-up."
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-700 dark:text-slate-200 outline-none resize-y focus-visible:ring-2 focus-visible:ring-primary"
                      />
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="test-assessment" className="text-sm font-semibold text-slate-700 dark:text-slate-200">Clinical assessment</label>
                      <textarea
                        id="test-assessment"
                        value={recordDoctorNotes}
                        onChange={(e) => setRecordDoctorNotes(e.target.value)}
                        rows={3}
                        placeholder="Add your interpretation or clinical notes."
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-700 dark:text-slate-200 outline-none resize-y focus-visible:ring-2 focus-visible:ring-primary"
                      />
                    </div>
                  </div>
                  </section>

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-6 border-t border-slate-200 dark:border-slate-800">
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Saving adds this test to the patient's record immediately.
                    </p>
                    <div className="flex flex-col-reverse sm:flex-row gap-3 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={resetRecordComposer}
                        disabled={isRecordSubmitting}
                        className="h-12 px-5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-sm disabled:opacity-60 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        Clear form
                      </button>
                      <button
                        type="button"
                        onClick={handleMedicalRecordSubmit}
                        disabled={isRecordSubmitting}
                        className="h-12 px-6 rounded-xl bg-primary text-white font-bold text-sm shadow-sm hover:bg-primary/90 disabled:opacity-60 flex items-center justify-center gap-2"
                      >
                        {isRecordSubmitting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                        {isRecordSubmitting ? 'Saving test...' : 'Save test to patient record'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-8 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5 sm:mb-8">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">Previous test records</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                      Approved results and documents for this patient.
                    </p>
                  </div>
                  <span className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 rounded-full self-start sm:self-auto">
                    {sortedRecords.length} {sortedRecords.length === 1 ? 'record' : 'records'}
                  </span>
                </div>

                {sortedRecords.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {sortedRecords.map((item: any) => {
                      const recordDateLabel = formatDate(item.testDate || item.createdAt);

                      return (
                        <div key={item._id || item.id} className="p-6 rounded-4xl border border-slate-100 dark:border-slate-800 hover:shadow-2xl hover:shadow-primary/5 transition-all group flex flex-col h-full bg-white dark:bg-slate-900">
                          <div className="flex items-center justify-between gap-3 mb-3">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                              Dated: {recordDateLabel}
                            </span>
                            {item.category === 'test_result' && (
                              <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100 text-[9px] font-black uppercase tracking-widest dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/30">
                                Approved Test
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-4 mb-6">
                            <h4 className="font-black text-slate-900 dark:text-white text-lg leading-snug group-hover:text-primary-500 transition-colors dark:group-hover:text-primary-300">
                              {item.testType || item.titleEn || item.title || 'Medical Record'}
                            </h4>
                            {item.eye && (
                              <span className="flex items-center gap-2 px-4 py-2 bg-pharco-blue-royal text-white rounded-2xl text-xs font-black shadow-md shadow-secondary/20 shrink-0 transition-transform hover:scale-105">
                                <Eye size={16} strokeWidth={3} />
                                {item.eye} Eye
                              </span>
                            )}
                          </div>

                          {item.fileUrl && item.fileType?.startsWith('image/') && (
                            <div className="w-full h-36 rounded-3xl overflow-hidden border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 mb-5">
                              <img src={item.fileUrl} alt={item.testType || 'Medical record'} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500" />
                            </div>
                          )}

                          <div className="space-y-4 mb-6">
                            <div className="p-4 rounded-2xl bg-slate-50/50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800">
                              <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Summary</p>
                              <p className="text-xs text-slate-600 dark:text-slate-400 font-medium leading-relaxed italic">
                                "{item.description || 'No summary added.'}"
                              </p>
                            </div>

                            {(item.iopOD !== undefined || item.iopOS !== undefined) && (
                              <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                                {item.iopOD !== undefined && (
                                  <div>
                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Right (OD)</p>
                                    <p className={cn(
                                      'text-sm font-black mt-1',
                                      item.iopOD > 21 ? 'text-rose-500' : item.iopOD < 10 ? 'text-amber-500' : 'text-emerald-500'
                                    )}>
                                      {item.iopOD} <span className="text-[9px] font-bold text-slate-400">mmHg</span>
                                    </p>
                                  </div>
                                )}
                                {item.iopOS !== undefined && (
                                  <div>
                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Left (OS)</p>
                                    <p className={cn(
                                      'text-sm font-black mt-1',
                                      item.iopOS > 21 ? 'text-rose-500' : item.iopOS < 10 ? 'text-amber-500' : 'text-emerald-500'
                                    )}>
                                      {item.iopOS} <span className="text-[9px] font-bold text-slate-400">mmHg</span>
                                    </p>
                                  </div>
                                )}
                              </div>
                            )}

                            {(item.cctOD !== undefined || item.cctOS !== undefined) && (
                              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
                                <p className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-3">Corneal thickness</p>
                                <div className="flex flex-wrap gap-4 text-sm text-slate-800 dark:text-slate-200">
                                  {item.cctOD !== undefined && <span>Right (OD): <strong>{item.cctOD} µm</strong></span>}
                                  {item.cctOS !== undefined && <span>Left (OS): <strong>{item.cctOS} µm</strong></span>}
                                </div>
                              </div>
                            )}

                            {item.doctorNotes && (
                              <div className="p-4 rounded-2xl bg-amber-50/30 dark:bg-amber-500/5 border border-amber-100/50 dark:border-amber-900/50 relative overflow-hidden">
                                <div className="absolute top-0 right-0 p-2 opacity-10">
                                  <ClipboardCheck size={40} />
                                </div>
                                <p className="text-[8px] font-black text-amber-600 dark:text-amber-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                                  <ClipboardCheck size={10} />
                                  Clinical Evaluation
                                </p>
                                <p className="text-xs text-amber-700 dark:text-amber-300 font-bold leading-relaxed">
                                  {item.doctorNotes}
                                </p>
                              </div>
                            )}
                          </div>

                          <div className="mt-auto pt-4 border-t border-slate-50 dark:border-slate-800 flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                                <ShieldAlert size={14} />
                              </div>
                              <div className="flex flex-col">
                                <span className="text-[9px] font-black text-slate-900 dark:text-white uppercase leading-none mb-1">
                                  {item.fileType?.split('/')[1]?.toUpperCase() || 'CLINICAL ENTRY'}
                                </span>
                                <span className="text-[9px] font-bold text-slate-400 uppercase leading-none">
                                  {item.fileSize ? `${(item.fileSize / 1024).toFixed(1)} KB` : 'No file attached'}
                                </span>
                              </div>
                            </div>

                            {item.fileUrl ? (
                              <a href={item.fileUrl} target="_blank" rel="noopener noreferrer">
                                <button className="h-10 px-5 bg-primary/5 hover:bg-primary/10 text-primary-600 rounded-2xl border border-primary/10 flex items-center gap-2.5 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/5 dark:text-primary-400">
                                  <span className="text-[10px] font-black uppercase tracking-widest">Open File</span>
                                  <ExternalLink size={14} strokeWidth={3} />
                                </button>
                              </a>
                            ) : (
                              <div className="px-4 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                Numeric Entry
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-20 text-center space-y-4">
                    <div className="w-16 h-16 bg-slate-50/50 rounded-full flex items-center justify-center mx-auto border border-dashed border-slate-200 dark:bg-slate-800/50 dark:border-slate-800">
                      <ShieldAlert className="text-slate-200" size={24} />
                    </div>
                    <p className="text-slate-400 font-bold text-sm tracking-tight text-center max-w-xs mx-auto">
                      No archival health records found.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="IOP Tracking" className="mt-0 space-y-6">
          <AnimatePresence mode="wait">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              {/* Analytics Header & Filters */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-6 shadow-sm">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center shadow-inner dark:text-blue-400">
                    <TrendingUp size={24} strokeWidth={2.5} />
                  </div>
                  <div>
                    <h3 className="font-black text-slate-900 dark:text-white text-base">Intraocular Pressure (IOP) Tracking</h3>
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Clinical Trend Analysis</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                   {/* Eye Selector */}
                   <div className="flex bg-slate-100/50 dark:bg-slate-800/50 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                    {[
                      { id: 'od', label: 'OD (Right)', icon: Eye },
                      { id: 'os', label: 'OS (Left)', icon: Eye },
                      { id: 'both', label: 'Both', icon: Activity }
                    ].map((eye) => (
                      <button
                        key={eye.id}
                        onClick={() => setIopEyeFilter(eye.id as any)}
                        className={cn(
                          "px-4 py-1.5 rounded-lg text-[10px] font-black transition-all flex items-center gap-2",
                          iopEyeFilter === eye.id 
                            ? "bg-white dark:bg-slate-900 text-primary shadow-sm" 
                            : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                        )}
                      >
                        {eye.label}
                      </button>
                    ))}
                  </div>

                  {/* Timeframe Selector */}
                  <div className="flex bg-slate-100/50 dark:bg-slate-800/50 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                    {[
                      { id: 'week', label: '1W' },
                      { id: 'month', label: '1M' },
                      { id: 'three_months', label: '3M' },
                      { id: 'all', label: 'All' }
                    ].map((time) => (
                      <button
                        key={time.id}
                        onClick={() => setIopTimeFilter(time.id as any)}
                        className={cn(
                          "px-3 py-1.5 rounded-lg text-[10px] font-black transition-all",
                          iopTimeFilter === time.id 
                            ? "bg-white dark:bg-slate-900 text-primary shadow-sm" 
                            : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                        )}
                      >
                        {time.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Stat Overview */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <IopStat 
                  label="Latest OD (Right)" 
                  value={latestOD ?? 'N/A'}
                  sub={latestODReading?.isPending ? 'mmHg · Pending' : 'mmHg'}
                  color="blue"
                  icon={ArrowUpRight}
                  trend={latestOD !== null && !latestODReading?.isPending ? (latestOD > 21 ? 'high' : 'normal') : undefined}
                />
                <IopStat 
                  label="Latest OS (Left)" 
                  value={latestOS ?? 'N/A'}
                  sub={latestOSReading?.isPending ? 'mmHg · Pending' : 'mmHg'}
                  color="purple"
                  icon={ArrowDownRight}
                  trend={latestOS !== null && !latestOSReading?.isPending ? (latestOS > 21 ? 'high' : 'normal') : undefined}
                />
                <IopStat 
                  label="Average OD (approved)"
                  value={avgOD ?? 'N/A'}
                  sub="mmHg" 
                  color="indigo"
                  icon={Activity}
                />
                <IopStat 
                  label="Average OS (approved)"
                  value={avgOS ?? 'N/A'}
                  sub="mmHg" 
                  color="cyan"
                  icon={Activity}
                />
              </div>

              {/* Main Graph Area */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
                <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2.5rem] p-4 sm:p-6 lg:p-8 shadow-sm">
                  <div className="flex items-center justify-between mb-5 sm:mb-8">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary dark:text-primary-300">
                        <TrendingUp size={16} />
                      </div>
                      <h4 className="font-black text-slate-900 dark:text-white text-xs uppercase tracking-widest">Pressure Timeline</h4>
                    </div>
                    <div className="flex items-center gap-4">
                      {iopEyeFilter !== 'os' && <div className="flex items-center gap-2 text-[10px] font-black text-blue-500"><div className="w-2.5 h-2.5 rounded-full bg-blue-500" /> OD</div>}
                      {iopEyeFilter !== 'od' && <div className="flex items-center gap-2 text-[10px] font-black text-purple-500"><div className="w-2.5 h-2.5 rounded-full bg-purple-500" /> OS</div>}
                    </div>
                  </div>
                  {visibleIopRecords.some((r) => r.isPending) && (
                    <p className="mb-4 text-xs font-semibold text-amber-700 dark:text-amber-400">
                      Pending review readings are shown in the timeline. Averages include approved readings only.
                    </p>
                  )}

                  <div className="h-[350px] w-full" key={`${iopTimeFilter}-${iopEyeFilter}`}>
                    {visibleIopRecords.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={visibleIopRecords}>
                          <defs>
                            <linearGradient id="colorOD" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                            </linearGradient>
                            <linearGradient id="colorOS" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#a855f7" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                          <XAxis 
                            dataKey="formattedDate" 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{ fontSize: 10, fontWeight: 700, fill: 'var(--muted-foreground)' }}
                            dy={10}
                          />
                          <YAxis 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{ fontSize: 10, fontWeight: 700, fill: 'var(--muted-foreground)' }}
                            dx={-10}
                            domain={[0, 'auto']}
                          />
                          <Tooltip 
                            content={({ active, payload, label }) => {
                              if (active && payload && payload.length) {
                                return (
                                  <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 p-4 rounded-2xl shadow-2xl flex flex-col gap-2">
                                    <p className="text-[10px] font-black text-slate-400 mb-1">{payload[0].payload.fullDate}</p>
                                    {payload[0].payload.isPending && <p className="text-[10px] font-black text-amber-600 dark:text-amber-400">Pending Review</p>}
                                    {payload.filter((p: any) => p.value !== null && p.value !== undefined).map((p: any) => (
                                      <div key={p.dataKey} className="flex items-center justify-between gap-4 sm:gap-6">
                                        <div className="flex items-center gap-2">
                                          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                                          <span className="text-xs font-black text-slate-600 dark:text-slate-300 uppercase">{p.dataKey === 'od' ? 'OD Right' : 'OS Left'}</span>
                                        </div>
                                        <span className="text-xs font-black text-slate-900 dark:text-white">{p.value} mmHg</span>
                                      </div>
                                    ))}
                                  </div>
                                );
                              }
                              return null;
                            }}
                          />
                          <ReferenceLine y={21} stroke="#ef4444" strokeDasharray="5 5" label={{ position: 'right', value: '21 mmHg', fill: '#ef4444', fontSize: 10, fontWeight: 900 }} />
                          {iopEyeFilter !== 'os' && (
                            <Area 
                              type="monotone" 
                              dataKey="od" 
                              stroke="#3b82f6" 
                              strokeWidth={3}
                              fillOpacity={1} 
                              fill="url(#colorOD)" 
                              dot={{ r: 4 }}
                              animationDuration={1500}
                            />
                          )}
                          {iopEyeFilter !== 'od' && (
                            <Area 
                              type="monotone" 
                              dataKey="os" 
                              stroke="#a855f7" 
                              strokeWidth={3}
                              fillOpacity={1} 
                              fill="url(#colorOS)" 
                              dot={{ r: 4 }}
                              animationDuration={1500}
                              animationBegin={300}
                            />
                          )}
                        </AreaChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-4">
                        <TrendingUp size={48} className="opacity-10" />
                        <p className="font-bold text-sm">
                          {iopRecords.length > 0 ? 'No IOP readings for this eye and time range' : 'No IOP readings recorded yet'}
                        </p>
                        {iopRecords.length > 0 && (iopTimeFilter !== 'all' || iopEyeFilter !== 'both') && (
                          <button
                            type="button"
                            onClick={() => { setIopTimeFilter('all'); setIopEyeFilter('both'); }}
                            className="text-sm font-bold text-primary hover:underline dark:text-primary-300"
                          >
                            Show all readings
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2.5rem] p-4 sm:p-6 lg:p-8 shadow-sm flex flex-col">
                   <div className="flex items-center gap-3 mb-5 sm:mb-8">
                      <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center dark:text-amber-400">
                        <TableIcon size={16} />
                      </div>
                      <h4 className="font-black text-slate-900 dark:text-white text-xs uppercase tracking-widest">Recent Logs</h4>
                    </div>

                    <div className="flex-1 overflow-auto custom-scrollbar -mx-4 px-4">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-slate-50 dark:border-slate-800 text-left">
                            <th className="pb-4 text-[9px] font-black text-slate-400 uppercase tracking-widest">Date</th>
                            <th className="pb-4 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">OD</th>
                            <th className="pb-4 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">OS</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[...visibleIopRecords].reverse().map((r) => (
                            <tr key={r.id} className="border-b border-slate-50/50 dark:border-slate-800/50 group hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                              <td className="py-3 text-[11px] font-bold text-slate-600 dark:text-slate-400">
                                <div className="flex flex-col">
                                  <span>{r.formattedDate}</span>
                                  {r.isPending && <span className="text-[8px] text-amber-500 font-bold uppercase">Pending Review</span>}
                                </div>
                              </td>
                              <td className="py-3 text-center">
                                <span className={cn(
                                  "text-[11px] font-black",
                                  r.od !== null && r.od > 21 ? "text-rose-500" : "text-slate-900 dark:text-white"
                                )}>{r.od ?? '-'}</span>
                              </td>
                              <td className="py-3 text-center">
                                <span className={cn(
                                  "text-[11px] font-black",
                                  r.os !== null && r.os > 21 ? "text-rose-500" : "text-slate-900 dark:text-white"
                                )}>{r.os ?? '-'}</span>
                              </td>
                            </tr>
                          ))}
                          {visibleIopRecords.length === 0 && (
                            <tr>
                              <td colSpan={3} className="py-20 text-center text-[10px] font-bold text-slate-400 italic">No logs in this range</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="mt-8 p-4 rounded-2xl bg-primary/5 border border-primary/10">
                      <div className="flex gap-3">
                        <Info size={16} className="text-primary shrink-0 mt-0.5 dark:text-primary-300" />
                        <p className="text-[10px] text-slate-600 dark:text-slate-400 font-semibold leading-relaxed">
                          Normal Intraocular Pressure (IOP) typically ranges from <span className="text-primary font-black dark:text-primary-300">10 to 21 mmHg</span>. Readings consistently above 21 may indicate ocular hypertension or risk of glaucoma.
                        </p>
                      </div>
                    </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </TabsContent>

        {TEST_TABS.map((config) => (
          <TabsContent key={config.key} value={config.label} className="mt-0">
            <PatientTestTab
              config={config}
              records={patient?.medicalRecords || []}
              tests={patient?.medicalTests || []}
              onAdd={() => openAddTest(config.dbValues[0])}
              onRefresh={() => void refetch()}
              refreshing={isFetching}
            />
          </TabsContent>
        ))}

        <TabsContent value="Medication Reminders">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-4xl p-4 sm:p-6 lg:p-8 shadow-sm">
            <div className="flex items-center justify-between mb-5 sm:mb-8">
              <h3 className="font-black text-slate-900 dark:text-white uppercase tracking-widest text-[10px]">Medication Schedules</h3>
              {typeof patient?.adherenceRate === 'number' && (
                <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-tight">Overall Adherence:</span>
                  <span className="text-sm font-black text-primary-500 dark:text-primary-300">{Math.round(patient.adherenceRate * 100)}%</span>
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">({patient.adherenceCounts?.taken ?? 0}/{patient.adherenceCounts?.due ?? 0} due doses)</span>
                  {patient.adherenceEstimated && <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">Estimate: older schedule has no saved time zone</span>}
                </div>
              )}
            </div>

            {allReminders.length > 0 ? (
              <div className="space-y-4">
                <div className="space-y-4">
                  {allReminders.map((reminder: any) => {
                    const isRecurring = reminder.frequency === 'daily' || reminder.frequency === 'weekly';
                    const displayStatus = reminder.todayStatus || (reminder.archivedAt ? 'archived' : isRecurring ? 'not_scheduled' : reminder.status);
                    const isPast = displayStatus === 'missed';
                    return (
                      <div key={reminder._id || reminder.id} className="p-5 rounded-3xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50/50 transition-all flex flex-wrap items-center justify-between gap-4 dark:hover:bg-slate-800/50">
                        <div className="flex items-center gap-5">
                          <div className={cn(
                            "w-12 h-12 rounded-2xl flex items-center justify-center transition-colors shadow-sm",
                            displayStatus === 'taken' ? "bg-emerald-50 text-emerald-500 dark:bg-emerald-500/10" :
                              displayStatus === 'skipped' ? "bg-rose-50 text-rose-500 dark:bg-rose-500/10" :
                                isPast ? "bg-amber-50 text-amber-500 dark:bg-amber-500/10" : "bg-slate-50 text-slate-400 dark:bg-slate-800"
                          )}>
                            {displayStatus === 'taken' ? <Plus size={20} strokeWidth={3} /> : <Clock size={20} strokeWidth={2.5} />}
                          </div>
                          <div>
                            <h4 className="font-black text-slate-900 dark:text-white text-sm">{reminder.medicationName || "Prescribed Medication"}</h4>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-bold">
                              {reminder.dosage} • {isRecurring
                                ? `${reminder.frequency === 'daily' ? 'Daily' : 'Weekly'} at ${formatTime(reminder.scheduledAt)}`
                                : `Scheduled for ${new Date(reminder.scheduledAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`}
                            </p>
                            {reminder.adherenceCounts?.due > 0 && (
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold mt-1">
                                {reminder.adherenceCounts.taken}/{reminder.adherenceCounts.due} taken • {reminder.adherenceCounts.skipped} skipped • {reminder.adherenceCounts.missed} missed
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-4 ml-auto">
                          <span className={cn(
                            "px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest",
                            displayStatus === 'taken' ? "bg-emerald-500 text-white" :
                              displayStatus === 'skipped' ? "bg-rose-500 text-white" :
                                isPast ? "bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400" : "bg-slate-100 text-slate-400 dark:bg-slate-800"
                          )}>
                            {displayStatus === 'taken' ? 'Taken today' :
                              displayStatus === 'skipped' ? 'Skipped today' :
                              displayStatus === 'archived' ? 'Archived' :
                              displayStatus === 'not_scheduled' ? 'Not scheduled today' :
                                isPast ? 'Missed today' : 'Upcoming today'}
                          </span>
                          {reminder.respondedAt && (
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tight">
                              Responded at {formatDateTime(reminder.respondedAt)}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {(remindersData as any)?.meta?.page < (remindersData as any)?.meta?.pages && (
                  <div className="pt-8 flex justify-center">
                    <Button
                      onClick={() => setReminderPage((prev: number) => prev + 1)}
                      disabled={isLoadingReminders}
                      className="bg-primary-500 hover:bg-primary-400 text-white h-10 px-4 sm:px-6 lg:px-8 rounded-xl font-bold text-[10px] uppercase tracking-widest transition-all gap-2 shadow-lg shadow-primary-500/20 active:scale-95 cursor-pointer"
                    >
                      {isLoadingReminders ? 'Loading...' : 'Load Older Reminders'}
                      {!isLoadingReminders && <ChevronRight size={14} />}
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-20 text-center space-y-4">
                <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto dark:bg-slate-800">
                  <Clock className="text-slate-300" size={24} />
                </div>
                <p className="text-slate-400 font-bold">No medication reminders found</p>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={!!selectedRx} onOpenChange={() => setSelectedRx(null)}>
        <DialogContent className="max-w-2xl rounded-4xl p-0 overflow-hidden border-none shadow-2xl dark:bg-slate-900">
          {selectedRx && (
            <div className="flex flex-col">
              {/* Streamlined Clinical Header */}
              <div className="px-6 py-5 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <h3 className="text-xl font-black text-slate-900 dark:text-white leading-tight truncate">
                    {selectedRx.title || selectedRx.diagnosis}
                  </h3>
                  <div className="flex items-center gap-3 mt-1 text-slate-400">
                    <p className="text-[11px] font-bold flex items-center gap-1.5 capitalize">
                      <Calendar size={12} strokeWidth={3} /> Issued {formatDate(selectedRx.createdAt)}
                    </p>
                  </div>
                </div>
                <Button
                  onClick={() => printPrescription({ rx: selectedRx, patient, doctor: user })}
                  variant="outline"
                  className="flex items-center gap-2 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs h-10 px-4 rounded-xl shadow-xs shrink-0"
                >
                  <Printer size={15} />
                  Print Prescription
                </Button>
              </div>

              {/* High-Density treatment review */}
              <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar bg-slate-50/30 dark:bg-slate-950/20">
                {/* Diagnosis & Notes summary info block */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {selectedRx.diagnosis && (
                    <div className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-500/5 border border-indigo-100/50 dark:border-indigo-500/20">
                      <p className="text-[9px] font-black text-indigo-500 uppercase tracking-widest leading-none mb-1.5">Primary Diagnosis</p>
                      <p className="text-[13px] font-bold text-slate-800 dark:text-slate-200 leading-tight">
                        {selectedRx.diagnosis}
                      </p>
                    </div>
                  )}
                  {selectedRx.notes && (
                    <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                      <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1.5">Clinical Note</p>
                      <p className="text-[12px] text-slate-500 dark:text-slate-400 font-medium italic leading-relaxed line-clamp-2">
                        "{selectedRx.notes}"
                      </p>
                    </div>
                  )}
                </div>

                {/* Treatment Regimen Table-like List */}
                <div className="space-y-3">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 ml-1">Treatment Regimen</p>
                  
                  <div className="space-y-3">
                    {selectedRx.medications?.map((med: any, idx: number) => (
                      <div key={idx} className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm group">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-4">
                          <div className="flex items-start gap-4">
                             <div className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-slate-800 text-primary flex items-center justify-center border border-slate-100 dark:border-slate-800 group-hover:scale-110 transition-transform dark:text-primary-300">
                                <Pill size={18} strokeWidth={2.5} />
                             </div>
                             <div className="min-w-0">
                               <div className="flex items-center gap-2 mb-1">
                                 <h5 className="font-black text-slate-900 dark:text-white text-base leading-none">{med.name}</h5>
                                 {med.eyeSide && (
                                   <span className="flex items-center gap-1 text-[8px] font-black text-white bg-pharco-orange px-2 py-0.5 rounded-lg uppercase tracking-wider shadow-sm shadow-orange-500/20">
                                      <Eye size={8} strokeWidth={3} />
                                      {med.eyeSide} Eye
                                   </span>
                                 )}
                               </div>
                               <p className="text-[12px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                                  {med.dosage} {med.type} • {med.frequency}x {med.frequencyUnit}
                               </p>
                             </div>
                          </div>

                          <div className="flex flex-wrap items-center sm:justify-end gap-3 shrink-0">
                            {med.scheduleTimes?.length > 0 && (
                              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-100 dark:border-slate-800 shadow-inner">
                                <Clock size={12} className="text-slate-400" />
                                <div className="flex gap-1.5">
                                  {med.scheduleTimes.map((t: string) => (
                                    <span key={t} className="text-[10px] font-black text-slate-700 dark:text-slate-300">
                                      {formatTime(t)}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                            <div className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-500/10 text-[10px] font-black text-primary rounded-xl border border-indigo-100/30 dark:text-primary-300 dark:border-indigo-500/30">
                              {med.duration ? `${med.duration} days` : 'Indefinite'}
                            </div>
                          </div>
                        </div>

                        {med.instructions && (
                          <div className="pt-3 border-t border-slate-50 dark:border-slate-800/50">
                            <div className="flex items-start gap-2.5">
                               <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                               <p className="text-xs text-slate-500 dark:text-slate-400 font-medium italic leading-relaxed">
                                "{med.instructions}"
                               </p>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Simplified Footer */}
              <div className="px-6 py-4 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center gap-4">
                <Button
                  onClick={() => printPrescription({ rx: selectedRx, patient, doctor: user })}
                  variant="outline"
                  className="flex items-center gap-2 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs h-11 px-5 rounded-xl shadow-xs"
                >
                  <Printer size={16} />
                  Print Prescription
                </Button>
                <Button
                  onClick={() => setSelectedRx(null)}
                  className="bg-primary hover:bg-primary/90 text-white rounded-xl px-4 sm:px-6 lg:px-8 font-bold text-sm h-11 shadow-lg shadow-primary/10 transition-all hover:scale-[1.02]"
                >
                  Close Review
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function IopStat({ label, value, sub, color, icon: Icon, trend }: { label: string; value: any; sub: string; color: string; icon: any; trend?: 'high' | 'normal' }) {
  const colors: Record<string, string> = {
    blue: "text-blue-600 bg-blue-50 dark:bg-blue-900/30 border-blue-100/50 dark:border-blue-800/50 dark:text-blue-400",
    purple: "text-purple-600 bg-purple-50 dark:bg-purple-900/30 border-purple-100/50 dark:border-purple-800/50 dark:text-purple-400",
    indigo: "text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 border-indigo-100/50 dark:border-indigo-800/50 dark:text-indigo-400",
    cyan: "text-cyan-600 bg-cyan-50 dark:bg-cyan-900/30 border-cyan-100/50 dark:border-cyan-800/50 dark:text-cyan-400",
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm group hover:scale-[1.02] transition-all">
      <div className="flex items-center justify-between mb-3">
        <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", colors[color])}>
          <Icon size={20} strokeWidth={2.5} />
        </div>
        {trend && (
          <span className={cn(
            "text-[8px] font-black uppercase px-2 py-0.5 rounded-full",
            trend === 'high' ? "bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400" : "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400"
          )}>
            {trend === 'high' ? 'High Risk' : 'Healthy'}
          </span>
        )}
      </div>
      <div>
        <div className="flex items-baseline gap-1">
          <p className="text-2xl font-black text-slate-900 dark:text-white">{value}</p>
          <span className="text-[10px] font-black text-slate-400 uppercase">{sub}</span>
        </div>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">{label}</p>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }: { icon: any; label: string; value: number | string; color: string }) {
  const [textColor, bgColor] = color.split(' ');
  return (
    <div className={cn("flex gap-5 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 transition-all hover:shadow-2xl hover:shadow-slate-200/50 dark:hover:shadow-none bg-white dark:bg-slate-900 group")}>
      <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm transition-transform group-hover:scale-110", textColor, bgColor)}>
        <Icon size={24} strokeWidth={2.5} />
      </div>
      <div>
        <p className="text-2xl font-black text-slate-900 dark:text-white leading-none mb-1.5">
          {value}
        </p>
        <p className="text-[10px] font-bold text-slate-400">
          {label}
        </p>
      </div>
    </div>
  );
}

function PermissionToggle({ id, type, enabled, label }: { id: string; type: 'chat' | 'test'; enabled: boolean; label: string }) {
  const { mutate, isPending } = useTogglePermission();

  return (
    <div className="flex shrink-0 flex-col items-center gap-1.5">
      <Switch
        checked={enabled}
        onCheckedChange={(val) => mutate({ id, type, enabled: val }, {
          onSuccess: () => toast.success(`${label} ${val ? 'enabled' : 'disabled'}`),
          onError: () => toast.error(`Could not update ${label.toLowerCase()}. Please try again.`),
        })}
        disabled={isPending}
        aria-label={`${enabled ? 'Disable' : 'Enable'} ${label.toLowerCase()}`}
      />
      <span aria-live="polite" className={cn('flex items-center gap-1 text-xs font-bold', isPending ? 'text-primary' : enabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400')}>
        {isPending && <Loader2 size={12} className="animate-spin" />}
        {isPending ? 'Saving...' : enabled ? 'On' : 'Off'}
      </span>
    </div>
  );
}
