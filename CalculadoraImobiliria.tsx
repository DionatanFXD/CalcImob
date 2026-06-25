import React, { useState, useEffect } from 'react';
import { differenceInMonths, differenceInDays, addMonths, format, parseISO, isValid, isBefore, isAfter, getDaysInMonth } from 'date-fns';
import { 
  Calculator, 
  CalendarDays, 
  Copy, 
  Download, 
  History as HistoryIcon, 
  Moon, 
  Sun, 
  Trash2, 
  Building2, 
  RefreshCcw, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight,
  DollarSign,
  FileText,
  Sparkles,
  MessageSquareText,
  FileSignature,
  Loader2,
  Coins,
  ClockAlert,
  LayoutDashboard,
  ChevronLeft,
  Percent,
  Calculator as CalculatorIcon,
  ScrollText,
  Plus,
  Share2,
  Printer,
  MapPin,
  FileDigit,
  Receipt
} from 'lucide-react';

// --- TIPAGENS ---
type Tab = 'dashboard' | 'penalty' | 'term' | 'proportional' | 'lateFee' | 'statement';

interface PenaltyResult {
  id: string;
  startDate: Date;
  endDate: Date;
  termDate: Date;
  rentValue: number;
  penaltyMonths: number;
  totalMonths: number;
  fulfilledMonths: number;
  remainingMonths: number;
  integralPenalty: number;
  proportionalPenalty: number;
}

interface TermResult {
  id: string;
  startDate: Date;
  termMonths: number;
  endDate: Date;
  totalDays: number;
  years: number;
  remainingM: number;
}

interface PropResult {
  id: string;
  rentValue: number;
  startDate: Date;
  endDate: Date;
  method: '30days' | 'realDays';
  daysOccupied: number;
  dailyValue: number;
  proportionalValue: number;
}

interface LateResult {
  id: string;
  rentValue: number;
  dueDate: Date;
  payDate: Date;
  daysLate: number;
  penaltyPct: number;
  penaltyValue: number;
  interestPct: number;
  interestValue: number;
  correctionValue: number;
  totalValue: number;
}

interface HistoryItem {
  id: string;
  type: Exclude<Tab, 'dashboard'>;
  timestamp: string;
  summary: string;
  details: string;
}

// --- FUNÇÕES UTILITÁRIAS ---
const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
};

const formatDate = (date: Date) => {
  if (!isValid(date)) return '';
  return format(date, 'dd/MM/yyyy');
};

const generateId = () => Math.random().toString(36).substring(2, 9);

const loadJsPDF = async () => {
  if (!(window as any).jspdf) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }
  return (window as any).jspdf.jsPDF;
};

const loadAutoTable = async () => {
  if (!(window as any).jspdf?.jsPDF?.API?.autoTable) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }
};

// --- COMPONENTES AUXILIARES ---
const InputGroup = ({ label, icon: Icon, children, error }: any) => (
  <div className="flex flex-col space-y-1.5 w-full">
    <label className="text-sm font-semibold text-stone-700 dark:text-stone-300 flex items-center gap-2">
      {Icon && <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
      {label}
    </label>
    {children}
    {error && <span className="text-xs text-red-500 animate-in fade-in flex items-center gap-1"><AlertCircle className="w-3 h-3"/> {error}</span>}
  </div>
);

const CurrencyInput = ({ value, onChange, error, id }: any) => {
  const displayValue = formatCurrency(value);
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\D/g, '');
    onChange(Number(val) / 100);
  };
  return (
    <input
      id={id}
      type="text"
      value={displayValue}
      onChange={handleChange}
      className={`w-full px-4 py-2.5 rounded-lg border bg-white dark:bg-stone-800 text-stone-900 dark:text-white transition-all duration-200 outline-none focus:ring-2 focus:ring-emerald-500 ${error ? 'border-red-500 focus:ring-red-500' : 'border-stone-300 dark:border-stone-700'}`}
      placeholder="R$ 0,00"
    />
  );
};

const PercentageInput = ({ value, onChange, error }: any) => {
  return (
    <div className="relative">
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        step="0.01"
        className={`w-full px-4 py-2.5 rounded-lg border bg-white dark:bg-stone-800 text-stone-900 dark:text-white transition-all duration-200 outline-none focus:ring-2 focus:ring-emerald-500 ${error ? 'border-red-500 focus:ring-red-500' : 'border-stone-300 dark:border-stone-700'}`}
        placeholder="0.00"
      />
      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 font-medium pointer-events-none">%</span>
    </div>
  );
};

// --- COMPONENTE PRINCIPAL ---
export default function App() {
  // Estados Gerais
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [isDark, setIsDark] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [copied, setCopied] = useState<string | null>(null);

  // Estados Aba 1: Multa
  const [penStartDate, setPenStartDate] = useState('');
  const [penEndDate, setPenEndDate] = useState('');
  const [penRentValue, setPenRentValue] = useState(0);
  const [penTermDate, setPenTermDate] = useState('');
  const [penMonthsTotal, setPenMonthsTotal] = useState(3);
  const [penError, setPenError] = useState<string | null>(null);
  const [penResult, setPenResult] = useState<PenaltyResult | null>(null);

  // Estados Assistente Inteligente (Gemini)
  const [llmResult, setLlmResult] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [llmError, setLlmError] = useState<string | null>(null);

  // Estados Aba 2: Prazo
  const [termStartDate, setTermStartDate] = useState('');
  const [termDuration, setTermDuration] = useState(30);
  const [termError, setTermError] = useState<string | null>(null);
  const [termResult, setTermResult] = useState<TermResult | null>(null);

  // Estados Aba 3: Aluguel Proporcional
  const [propRentValue, setPropRentValue] = useState(0);
  const [propStartDate, setPropStartDate] = useState('');
  const [propEndDate, setPropEndDate] = useState('');
  const [propMethod, setPropMethod] = useState<'30days' | 'realDays'>('30days');
  const [propError, setPropError] = useState<string | null>(null);
  const [propResult, setPropResult] = useState<PropResult | null>(null);

  // Estados Aba 4: Juros e Multa
  const [lateRentValue, setLateRentValue] = useState(0);
  const [lateDueDate, setLateDueDate] = useState('');
  const [latePayDate, setLatePayDate] = useState('');
  const [latePenaltyPct, setLatePenaltyPct] = useState(10);
  const [lateInterestPct, setLateInterestPct] = useState(1);
  const [lateHasCorrection, setLateHasCorrection] = useState(false);
  const [lateCorrectionValue, setLateCorrectionValue] = useState(0);
  const [lateError, setLateError] = useState<string | null>(null);
  const [lateResult, setLateResult] = useState<LateResult | null>(null);

  // Estados Aba 5: Demonstrativo
  const [stmtTenant, setStmtTenant] = useState('');
  const [stmtLandlord, setStmtLandlord] = useState('');
  const [stmtAddress, setStmtAddress] = useState('');
  const [stmtContract, setStmtContract] = useState('');
  const [stmtEmission, setStmtEmission] = useState(format(new Date(), 'yyyy-MM-dd'));
  
  const [stmtPenaltyPct, setStmtPenaltyPct] = useState(10);
  const [stmtInterestPct, setStmtInterestPct] = useState(1);
  const [stmtCorrection, setStmtCorrection] = useState(0);
  const [stmtLawyerPct, setStmtLawyerPct] = useState(0);
  const [stmtAdminCosts, setStmtAdminCosts] = useState(0);
  const [stmtNotes, setStmtNotes] = useState('Solicitamos a regularização dos débitos acima relacionados. Em caso de dúvidas, favor entrar em contato com a administração.');

  const [stmtDebits, setStmtDebits] = useState<{id: string, description: string, dueDate: string, value: number}[]>([]);
  const [newDebitDesc, setNewDebitDesc] = useState('');
  const [newDebitDue, setNewDebitDue] = useState('');
  const [newDebitValue, setNewDebitValue] = useState(0);

  // Efeitos
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') setIsDark(true);
    
    const savedHistory = localStorage.getItem('contractHistory');
    if (savedHistory) setHistory(JSON.parse(savedHistory));
  }, []);

  useEffect(() => {
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  // Histórico
  const addToHistory = (item: HistoryItem) => {
    const newHistory = [item, ...history].slice(0, 15);
    setHistory(newHistory);
    localStorage.setItem('contractHistory', JSON.stringify(newHistory));
  };

  const clearHistory = () => {
    setHistory([]);
    localStorage.removeItem('contractHistory');
  };

  // Funções Gerais de UI
  const handleCopy = (text: string, type: string) => {
    navigator.clipboard.writeText(text);
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  };

  const baseInputClasses = "w-full px-4 py-2.5 rounded-lg border bg-white dark:bg-stone-800 text-stone-900 dark:text-white border-stone-300 dark:border-stone-700 transition-all duration-200 outline-none focus:ring-2 focus:ring-emerald-500";

  // ================= CÁLCULOS ================= //

  // --- ABA 1: MULTA ---
  const handleCalculatePenalty = () => {
    setPenError(null);
    if (!penStartDate || !penEndDate || !penTermDate || !penRentValue || !penMonthsTotal) {
      setPenError("Preencha todos os campos obrigatórios.");
      return;
    }

    const start = parseISO(penStartDate);
    const end = parseISO(penEndDate);
    const term = parseISO(penTermDate);

    if (isBefore(end, start)) return setPenError("A data de término não pode ser anterior à data de início.");
    if (isBefore(term, start)) return setPenError("A data de rescisão não pode ser anterior à data de início.");
    if (isAfter(term, end)) return setPenError("A data de rescisão não pode ser posterior ao término do contrato.");

    const totalMonths = differenceInMonths(end, start);
    if (totalMonths <= 0) return setPenError("O prazo deve ser de pelo menos 1 mês para este cálculo.");

    const fulfilledMonths = differenceInMonths(term, start);
    const remainingMonths = Math.max(0, totalMonths - fulfilledMonths);
    const integralPenalty = penRentValue * penMonthsTotal;
    const proportionalPenalty = (integralPenalty / totalMonths) * remainingMonths;

    const result: PenaltyResult = { id: generateId(), startDate: start, endDate: end, termDate: term, rentValue: penRentValue, penaltyMonths: penMonthsTotal, totalMonths, fulfilledMonths, remainingMonths, integralPenalty, proportionalPenalty };
    setPenResult(result);
    addToHistory({ id: result.id, type: 'penalty', timestamp: new Date().toISOString(), summary: `Multa: ${formatCurrency(result.proportionalPenalty)}`, details: `Início: ${formatDate(start)} | Restantes: ${remainingMonths} meses` });
  };

  const handleClearPenalty = () => {
    setPenStartDate(''); setPenEndDate(''); setPenTermDate(''); setPenRentValue(0); setPenMonthsTotal(3); setPenResult(null); setPenError(null); setLlmResult(null); setLlmError(null);
  };

  const copyPenaltyText = () => {
    if (!penResult) return;
    const text = `CÁLCULO DE MULTA CONTRATUAL\n-----------------------------\nPrazo Total: ${penResult.totalMonths} meses\nMeses Cumpridos: ${penResult.fulfilledMonths} meses\nMeses Restantes: ${penResult.remainingMonths} meses\n\nMulta Integral: ${formatCurrency(penResult.integralPenalty)}\nMulta Proporcional: ${formatCurrency(penResult.proportionalPenalty)}`;
    handleCopy(text, 'penalty');
  };

  // --- ABA 2: PRAZO ---
  const handleCalculateTerm = () => {
    setTermError(null);
    if (!termStartDate || !termDuration) return setTermError("Preencha todos os campos obrigatórios.");

    const start = parseISO(termStartDate);
    if (!isValid(start)) return setTermError("Data inválida.");

    const end = addMonths(start, termDuration);
    const totalDays = differenceInDays(end, start);
    const years = Math.floor(termDuration / 12);
    const remainingM = termDuration % 12;

    const result: TermResult = { id: generateId(), startDate: start, termMonths: termDuration, endDate: end, totalDays, years, remainingM };
    setTermResult(result);
    addToHistory({ id: result.id, type: 'term', timestamp: new Date().toISOString(), summary: `Término: ${formatDate(end)}`, details: `Prazo: ${termDuration} meses` });
  };

  const handleClearTerm = () => {
    setTermStartDate(''); setTermDuration(30); setTermResult(null); setTermError(null);
  };

  const copyTermText = () => {
    if (!termResult) return;
    const text = `CÁLCULO DE PRAZO CONTRATUAL\n-----------------------------\nInício: ${formatDate(termResult.startDate)}\nPrazo: ${termResult.termMonths} meses\nTérmino: ${formatDate(termResult.endDate)}\nDuração Total: ${termResult.totalDays} dias (${termResult.years} anos e ${termResult.remainingM} meses)`;
    handleCopy(text, 'term');
  };

  // --- ABA 3: PROPORCIONAL ---
  const handleCalculateProp = () => {
    setPropError(null);
    if (!propStartDate || !propEndDate || !propRentValue) return setPropError("Preencha todos os campos obrigatórios.");

    const start = parseISO(propStartDate);
    const end = parseISO(propEndDate);

    if (isBefore(end, start)) return setPropError("A data final não pode ser anterior à data inicial.");

    // Contagem inclusiva de dias (ex: dia 18 até dia 30 = 13 dias)
    const daysOccupied = Math.abs(differenceInDays(end, start)) + 1;
    
    let baseDays = 30;
    if (propMethod === 'realDays') {
      baseDays = getDaysInMonth(start);
    }

    const dailyValue = propRentValue / baseDays;
    const proportionalValue = dailyValue * daysOccupied;

    const result: PropResult = { id: generateId(), rentValue: propRentValue, startDate: start, endDate: end, method: propMethod, daysOccupied, dailyValue, proportionalValue };
    setPropResult(result);
    addToHistory({ id: result.id, type: 'proportional', timestamp: new Date().toISOString(), summary: `Aluguel Proporcional: ${formatCurrency(result.proportionalValue)}`, details: `${daysOccupied} dias (${propMethod === '30days' ? 'Base 30' : 'Dias Reais'})` });
  };

  const handleClearProp = () => {
    setPropStartDate(''); setPropEndDate(''); setPropRentValue(0); setPropMethod('30days'); setPropResult(null); setPropError(null);
  };

  const copyPropText = () => {
    if (!propResult) return;
    const text = `CÁLCULO DE ALUGUEL PROPORCIONAL\n-----------------------------\nValor Integral: ${formatCurrency(propResult.rentValue)}\nPeríodo: ${formatDate(propResult.startDate)} a ${formatDate(propResult.endDate)}\nDias Ocupados: ${propResult.daysOccupied} dias\nMétodo: ${propResult.method === '30days' ? 'Base de 30 dias' : 'Dias reais do mês'}\n\nValor Diário: ${formatCurrency(propResult.dailyValue)}\nVALOR PROPORCIONAL A COBRAR: ${formatCurrency(propResult.proportionalValue)}`;
    handleCopy(text, 'proportional');
  };

  // --- ABA 4: JUROS E MULTA ---
  const handleCalculateLate = () => {
    setLateError(null);
    if (!lateDueDate || !latePayDate || !lateRentValue) return setLateError("Preencha os dados de datas e valor.");

    const due = parseISO(lateDueDate);
    const pay = parseISO(latePayDate);

    if (isBefore(pay, due)) return setLateError("A data de pagamento não pode ser anterior ao vencimento neste simulador.");

    const daysLate = Math.max(0, differenceInDays(pay, due));
    
    // Multa
    const penaltyValue = lateRentValue * (latePenaltyPct / 100);
    
    // Juros
    const monthlyInterest = lateRentValue * (lateInterestPct / 100);
    const dailyInterest = monthlyInterest / 30;
    const interestValue = dailyInterest * daysLate;

    // Correção Monetária
    const correction = lateHasCorrection ? lateCorrectionValue : 0;

    const totalValue = lateRentValue + penaltyValue + interestValue + correction;

    const result: LateResult = { id: generateId(), rentValue: lateRentValue, dueDate: due, payDate: pay, daysLate, penaltyPct: latePenaltyPct, penaltyValue, interestPct: lateInterestPct, interestValue, correctionValue: correction, totalValue };
    setLateResult(result);
    addToHistory({ id: result.id, type: 'lateFee', timestamp: new Date().toISOString(), summary: `Total Atualizado: ${formatCurrency(result.totalValue)}`, details: `Atraso: ${daysLate} dias | Orig.: ${formatCurrency(lateRentValue)}` });
  };

  const handleClearLate = () => {
    setLateDueDate(''); setLatePayDate(''); setLateRentValue(0); setLatePenaltyPct(10); setLateInterestPct(1); setLateHasCorrection(false); setLateCorrectionValue(0); setLateResult(null); setLateError(null);
  };

  const copyLateText = () => {
    if (!lateResult) return;
    const text = `DEMONSTRATIVO DE ATRASO\n-----------------------------\nVencimento: ${formatDate(lateResult.dueDate)}\nPagamento: ${formatDate(lateResult.payDate)}\nDias em Atraso: ${lateResult.daysLate} dias\n\nValor Original: ${formatCurrency(lateResult.rentValue)}\nMulta (${lateResult.penaltyPct}%): ${formatCurrency(lateResult.penaltyValue)}\nJuros (${lateResult.interestPct}% a.m): ${formatCurrency(lateResult.interestValue)}${lateResult.correctionValue > 0 ? `\nCorreção Monetária: ${formatCurrency(lateResult.correctionValue)}` : ''}\n\nTOTAL ATUALIZADO: ${formatCurrency(lateResult.totalValue)}`;
    handleCopy(text, 'lateFee');
  };

  // --- LÓGICA DO DEMONSTRATIVO (ABA 5) ---
  const handleAddDebit = () => {
    if (!newDebitDesc || !newDebitDue || !newDebitValue) return;
    setStmtDebits([...stmtDebits, { id: generateId(), description: newDebitDesc, dueDate: newDebitDue, value: newDebitValue }]);
    setNewDebitDesc(''); setNewDebitDue(''); setNewDebitValue(0);
  };

  const removeDebit = (id: string) => {
    setStmtDebits(stmtDebits.filter(d => d.id !== id));
  };

  const calculatedDebits = stmtDebits.map(debit => {
    const due = parseISO(debit.dueDate);
    const emission = parseISO(stmtEmission);
    const daysLate = isValid(due) && isValid(emission) ? Math.max(0, differenceInDays(emission, due)) : 0;
    const penalty = daysLate > 0 ? debit.value * (stmtPenaltyPct / 100) : 0;
    const interest = daysLate > 0 ? (debit.value * (stmtInterestPct / 100) / 30) * daysLate : 0;
    const updated = debit.value + penalty + interest;
    return { ...debit, daysLate, penalty, interest, updated };
  });

  const stmtTotalOriginal = calculatedDebits.reduce((acc, d) => acc + d.value, 0);
  const stmtTotalPenalty = calculatedDebits.reduce((acc, d) => acc + d.penalty, 0);
  const stmtTotalInterest = calculatedDebits.reduce((acc, d) => acc + d.interest, 0);
  const stmtSubTotal = stmtTotalOriginal + stmtTotalPenalty + stmtTotalInterest + stmtCorrection;
  const stmtLawyerFees = stmtSubTotal * (stmtLawyerPct / 100);
  const stmtGrandTotal = stmtSubTotal + stmtLawyerFees + stmtAdminCosts;

  const handleClearStatement = () => {
    setStmtTenant(''); setStmtLandlord(''); setStmtAddress(''); setStmtContract(''); 
    setStmtEmission(format(new Date(), 'yyyy-MM-dd'));
    setStmtPenaltyPct(10); setStmtInterestPct(1); setStmtCorrection(0); setStmtLawyerPct(0); setStmtAdminCosts(0);
    setStmtDebits([]); setStmtNotes('Solicitamos a regularização dos débitos acima relacionados. Em caso de dúvidas, favor entrar em contato com a administração.');
  };

  const copyStatementText = () => {
    if (stmtDebits.length === 0) return;
    let text = `DEMONSTRATIVO DE DÉBITOS\nLocatário: ${stmtTenant || 'N/I'}\nImóvel: ${stmtAddress || 'N/I'}\nData: ${formatDate(parseISO(stmtEmission))}\n\nDÉBITOS:\n`;
    calculatedDebits.forEach(d => {
      text += `- ${d.description}: Orig: ${formatCurrency(d.value)} | Multa: ${formatCurrency(d.penalty)} | Juros: ${formatCurrency(d.interest)} | Atualizado: ${formatCurrency(d.updated)}\n`;
    });
    text += `\nRESUMO:\nTotal Original: ${formatCurrency(stmtTotalOriginal)}\nMultas: ${formatCurrency(stmtTotalPenalty)}\nJuros: ${formatCurrency(stmtTotalInterest)}\n`;
    if (stmtCorrection > 0) text += `Correção: ${formatCurrency(stmtCorrection)}\n`;
    if (stmtLawyerFees > 0) text += `Honorários: ${formatCurrency(stmtLawyerFees)}\n`;
    if (stmtAdminCosts > 0) text += `Custas: ${formatCurrency(stmtAdminCosts)}\n`;
    text += `\nTOTAL GERAL A PAGAR: ${formatCurrency(stmtGrandTotal)}`;
    handleCopy(text, 'statement');
  };

  const shareStatement = async () => {
    if (navigator.share) {
      try {
         await navigator.share({
           title: 'Demonstrativo de Débitos',
           text: `Confira o demonstrativo de débitos locatícios no valor de ${formatCurrency(stmtGrandTotal)}.`,
         });
      } catch (error) { console.log('Erro ao compartilhar', error); }
    }
  };

  // ================= API GEMINI ================= //
  const callGeminiAPI = async (prompt: string) => {
    setIsGenerating(true); setLlmError(null); setLlmResult(null);
    const apiKey = "";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
    const payload = { contents: [{ parts: [{ text: prompt }] }], systemInstruction: { parts: [{ text: "Você é um assistente jurídico e corretor de imóveis experiente atuando no Brasil. Suas respostas devem ser amigáveis, precisas, profissionais e diretas." }] } };
    
    try {
      const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setLlmResult(data.candidates?.[0]?.content?.parts?.[0]?.text || '');
    } catch (err) {
      setLlmError("Ocorreu um erro ao conectar com o assistente. Verifique sua conexão.");
    } finally { setIsGenerating(false); }
  };

  const handleGenerateMessage = () => {
    if (!penResult) return;
    const prompt = `Escreva uma mensagem de WhatsApp para um inquilino saindo do imóvel antes do término do contrato.\nDados:\n- Prazo original: ${penResult.totalMonths} meses.\n- Cumpridos: ${penResult.fulfilledMonths} meses.\n- Multa proporcional: ${formatCurrency(penResult.proportionalPenalty)}.\nExplique de forma gentil como o valor foi alcançado conforme a Lei do Inquilinato. Assine como "Sua Imobiliária". Sem placeholders.`;
    callGeminiAPI(prompt);
  };

  const handleGenerateDraft = () => {
    if (!penResult) return;
    const prompt = `Gere APENAS o texto de uma cláusula referente à rescisão antecipada e aplicação da multa para um "Termo de Distrato".\nInício: ${formatDate(penResult.startDate)}\nRescisão: ${formatDate(penResult.termDate)}\nMulta Integral: ${formatCurrency(penResult.integralPenalty)}\nMulta Proporcional Apurada: ${formatCurrency(penResult.proportionalPenalty)}\nSeja formal e jurídico, cite o art. 4º da Lei 8.245/91.`;
    callGeminiAPI(prompt);
  };

  // ================= GERAÇÃO DE PDF ================= //
  const getCommonPdfDoc = async (title: string, subtitle: string) => {
    const jsPDF = await loadJsPDF();
    const doc = new jsPDF();
    const primaryDark: [number, number, number] = [6, 78, 59];
    
    doc.setFillColor(...primaryDark);
    doc.rect(0, 0, 210, 45, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.text("Calculadora de Contratos Imobiliários", 105, 22, { align: "center" });
    doc.setFontSize(14);
    doc.setFont("helvetica", "normal");
    doc.text(title, 105, 32, { align: "center" });
    
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(12);
    return doc;
  };

  const addPdfFooter = (doc: any) => {
    doc.setTextColor(148, 163, 184);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Gerado em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm")} pelo sistema CalcImob.`, 105, 285, { align: "center" });
  };

  const exportPenaltyPDF = async () => {
    if (!penResult) return;
    const doc = await getCommonPdfDoc("Relatório de Rescisão e Multa", "");
    const secondaryOlive: [number, number, number] = [77, 124, 15];

    doc.setFont("helvetica", "bold"); doc.text("1. DADOS DO CONTRATO", 20, 65); doc.setLineWidth(0.5); doc.line(20, 67, 190, 67);
    doc.setFont("helvetica", "normal"); doc.text(`Data de Início: ${formatDate(penResult.startDate)}`, 20, 78); doc.text(`Data de Término (Prevista): ${formatDate(penResult.endDate)}`, 20, 86); doc.text(`Valor Mensal do Aluguel: ${formatCurrency(penResult.rentValue)}`, 20, 94); doc.text(`Duração Total: ${penResult.totalMonths} meses`, 20, 102);

    doc.setFont("helvetica", "bold"); doc.text("2. DADOS DA RESCISÃO", 20, 122); doc.line(20, 124, 190, 124);
    doc.setFont("helvetica", "normal"); doc.text(`Data da Rescisão: ${formatDate(penResult.termDate)}`, 20, 135); doc.text(`Tempo Cumprido: ${penResult.fulfilledMonths} meses`, 20, 143); doc.text(`Tempo Restante: ${penResult.remainingMonths} meses`, 20, 151);

    doc.setFont("helvetica", "bold"); doc.text("3. CÁLCULO DA MULTA", 20, 171); doc.line(20, 173, 190, 173);
    doc.setFont("helvetica", "normal"); doc.text(`Multa Integral Pactuada: ${formatCurrency(penResult.integralPenalty)}`, 20, 184);
    doc.setFont("helvetica", "italic"); doc.setTextColor(100, 116, 139); doc.text("Fórmula: (Multa Integral ÷ Prazo Total) × Meses Restantes", 20, 196);
    
    doc.setFillColor(...secondaryOlive); doc.rect(20, 206, 170, 28, 'F'); doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(16);
    doc.text(`Multa Proporcional: ${formatCurrency(penResult.proportionalPenalty)}`, 105, 225, { align: "center" });
    
    addPdfFooter(doc);
    doc.save(`Multa_${format(new Date(), 'yyyyMMdd_HHmm')}.pdf`);
  };

  const exportPropPDF = async () => {
    if (!propResult) return;
    const doc = await getCommonPdfDoc("Relatório de Aluguel Proporcional", "");
    const secondaryOlive: [number, number, number] = [77, 124, 15];

    doc.setFont("helvetica", "bold"); doc.text("1. PARÂMETROS", 20, 65); doc.setLineWidth(0.5); doc.line(20, 67, 190, 67);
    doc.setFont("helvetica", "normal"); doc.text(`Valor Integral do Aluguel: ${formatCurrency(propResult.rentValue)}`, 20, 78); doc.text(`Período Calculado: ${formatDate(propResult.startDate)} a ${formatDate(propResult.endDate)}`, 20, 86); doc.text(`Quantidade de Dias Ocupados: ${propResult.daysOccupied} dias`, 20, 94);

    doc.setFont("helvetica", "bold"); doc.text("2. CÁLCULO APLICADO", 20, 114); doc.line(20, 116, 190, 116);
    doc.setFont("helvetica", "normal"); doc.text(`Método Utilizado: ${propResult.method === '30days' ? 'Base de 30 dias comerciais' : 'Dias reais do mês'}`, 20, 129); doc.text(`Valor Diário Encontrado: ${formatCurrency(propResult.dailyValue)}`, 20, 137);
    
    doc.setFillColor(...secondaryOlive); doc.rect(20, 157, 170, 28, 'F'); doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(16);
    doc.text(`Valor Proporcional a Cobrar: ${formatCurrency(propResult.proportionalValue)}`, 105, 176, { align: "center" });
    
    addPdfFooter(doc);
    doc.save(`Proporcional_${format(new Date(), 'yyyyMMdd_HHmm')}.pdf`);
  };

  const exportLatePDF = async () => {
    if (!lateResult) return;
    const doc = await getCommonPdfDoc("Relatório de Juros e Multa", "");
    const secondaryOlive: [number, number, number] = [77, 124, 15];

    doc.setFont("helvetica", "bold"); doc.text("1. DADOS DO DÉBITO", 20, 65); doc.setLineWidth(0.5); doc.line(20, 67, 190, 67);
    doc.setFont("helvetica", "normal"); doc.text(`Vencimento Original: ${formatDate(lateResult.dueDate)}`, 20, 78); doc.text(`Data do Pagamento: ${formatDate(lateResult.payDate)}`, 20, 86); doc.text(`Dias em Atraso: ${lateResult.daysLate} dias`, 20, 94);

    doc.setFont("helvetica", "bold"); doc.text("2. COMPOSIÇÃO DOS VALORES", 20, 114); doc.line(20, 116, 190, 116);
    doc.setFont("helvetica", "normal"); doc.text(`Valor Original do Aluguel: ${formatCurrency(lateResult.rentValue)}`, 20, 129); doc.text(`Multa Aplicada (${lateResult.penaltyPct}%): ${formatCurrency(lateResult.penaltyValue)}`, 20, 137); doc.text(`Juros Acumulados (${lateResult.interestPct}% a.m): ${formatCurrency(lateResult.interestValue)}`, 20, 145);
    if (lateResult.correctionValue > 0) doc.text(`Correção Monetária Adicional: ${formatCurrency(lateResult.correctionValue)}`, 20, 153);
    
    doc.setFillColor(...secondaryOlive); doc.rect(20, 173, 170, 28, 'F'); doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(16);
    doc.text(`Valor Total Atualizado: ${formatCurrency(lateResult.totalValue)}`, 105, 192, { align: "center" });
    
    addPdfFooter(doc);
    doc.save(`Atraso_${format(new Date(), 'yyyyMMdd_HHmm')}.pdf`);
  };

  const exportStatementPDF = async () => {
    if (stmtDebits.length === 0) return;
    const jsPDF = await loadJsPDF();
    await loadAutoTable();
    const doc = new jsPDF();
    const primaryDark: [number, number, number] = [6, 78, 59];
    
    // Cabeçalho
    doc.setFillColor(...primaryDark); doc.rect(0, 0, 210, 45, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(18);
    doc.text("DEMONSTRATIVO DE DÉBITOS LOCATÍCIOS", 105, 25, { align: "center" });
    doc.setFontSize(11); doc.setFont("helvetica", "normal");
    doc.text(`Data de Emissão: ${formatDate(parseISO(stmtEmission))}`, 105, 33, { align: "center" });
    
    // Dados
    doc.setTextColor(30, 41, 59); doc.setFontSize(10);
    doc.setFont("helvetica", "bold"); doc.text("DADOS DO CONTRATO", 14, 55); doc.setLineWidth(0.3); doc.line(14, 57, 196, 57);
    doc.setFont("helvetica", "normal");
    doc.text(`Locatário: ${stmtTenant || 'Não informado'}`, 14, 64);
    doc.text(`Proprietário: ${stmtLandlord || 'Não informado'}`, 14, 70);
    doc.text(`Endereço do Imóvel: ${stmtAddress || 'Não informado'}`, 14, 76);
    if (stmtContract) doc.text(`Contrato Nº: ${stmtContract}`, 14, 82);

    // Tabela usando jspdf-autotable
    const tableColumn = ["Competência", "Vencimento", "Original", "Dias", "Multa", "Juros", "Atualizado"];
    const tableRows = calculatedDebits.map(d => [
      d.description, formatDate(parseISO(d.dueDate)), formatCurrency(d.value), 
      d.daysLate.toString(), formatCurrency(d.penalty), formatCurrency(d.interest), formatCurrency(d.updated)
    ]);

    let finalY = 90;
    (doc as any).autoTable({
      startY: 90,
      head: [tableColumn],
      body: tableRows,
      theme: 'striped',
      headStyles: { fillColor: primaryDark, fontSize: 9 },
      styles: { fontSize: 8, cellPadding: 3 },
      didDrawPage: (data: any) => { finalY = data.cursor.y; }
    });

    // Resumo
    finalY += 10;
    doc.setFont("helvetica", "bold"); doc.setFontSize(10);
    doc.text("RESUMO FINANCEIRO", 14, finalY); doc.line(14, finalY + 2, 196, finalY + 2);
    finalY += 8;
    doc.setFont("helvetica", "normal"); doc.setFontSize(9);
    doc.text(`Total Original: ${formatCurrency(stmtTotalOriginal)}`, 14, finalY += 6);
    doc.text(`Total de Multas: ${formatCurrency(stmtTotalPenalty)}`, 14, finalY += 6);
    doc.text(`Total de Juros: ${formatCurrency(stmtTotalInterest)}`, 14, finalY += 6);
    if (stmtCorrection > 0) doc.text(`Correção Monetária: ${formatCurrency(stmtCorrection)}`, 14, finalY += 6);
    if (stmtLawyerFees > 0) doc.text(`Honorários Advocatícios: ${formatCurrency(stmtLawyerFees)}`, 14, finalY += 6);
    if (stmtAdminCosts > 0) doc.text(`Custas Administrativas: ${formatCurrency(stmtAdminCosts)}`, 14, finalY += 6);

    // Box com Total a pagar
    const boxY = finalY - 26;
    doc.setFillColor(241, 245, 249); 
    doc.rect(120, boxY, 76, 22, 'F');
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(10);
    doc.text("TOTAL GERAL A PAGAR", 158, boxY + 8, { align: "center" });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(formatCurrency(stmtGrandTotal), 158, boxY + 16, { align: "center" });

    // Observações finais
    finalY = Math.max(finalY, boxY + 22) + 10;
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    const splitNotes = doc.splitTextToSize(`Observações: ${stmtNotes}`, 180);
    doc.text(splitNotes, 14, finalY);

    addPdfFooter(doc);
    doc.save(`Demonstrativo_${format(new Date(), 'yyyyMMdd_HHmm')}.pdf`);
  };

  // ================= COMPONENTES RENDERIZÁVEIS ================= //
  
  const TabSelector = () => (
    <div className="flex flex-col sm:flex-row gap-2 mb-6 animate-in slide-in-from-top-2">
      <button onClick={() => setActiveTab('dashboard')} className="p-3 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors flex items-center justify-center text-stone-500 dark:text-stone-400">
        <ChevronLeft className="w-5 h-5" />
      </button>
      {[
        { id: 'penalty', label: 'Multa', icon: CalculatorIcon },
        { id: 'term', label: 'Prazo', icon: CalendarDays },
        { id: 'proportional', label: 'Proporcional', icon: Coins },
        { id: 'lateFee', label: 'Atrasos', icon: ClockAlert },
        { id: 'statement', label: 'Demonstrativo', icon: ScrollText }
      ].map(tab => (
        <button
          key={tab.id}
          onClick={() => setActiveTab(tab.id as Tab)}
          className={`flex-1 py-3 px-3 rounded-xl flex items-center justify-center gap-2 font-semibold text-sm transition-all duration-300 ${activeTab === tab.id ? 'bg-emerald-100 dark:bg-emerald-900/40 shadow-sm text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50' : 'text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-700 bg-stone-100/50 dark:bg-stone-800/50 border border-transparent'}`}
        >
          <tab.icon className="w-4 h-4" />
          <span className="hidden md:inline">{tab.label}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className={`min-h-screen ${isDark ? 'dark' : ''}`}>
      <div className="min-h-screen bg-stone-100 dark:bg-stone-950 text-stone-900 dark:text-stone-100 font-sans transition-colors duration-300">
        
        {/* HEADER */}
        <header className="bg-emerald-900 text-white shadow-md sticky top-0 z-20">
          <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => setActiveTab('dashboard')}>
              <div className="p-2 bg-emerald-800 rounded-lg">
                <Building2 className="w-6 h-6 text-emerald-300" />
              </div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight">Calc<span className="text-emerald-400">Imob</span></h1>
            </div>
            <button 
              onClick={() => setIsDark(!isDark)}
              className="p-2 rounded-full hover:bg-emerald-800 transition-colors"
              title="Alternar Modo Escuro"
            >
              {isDark ? <Sun className="w-5 h-5 text-amber-300" /> : <Moon className="w-5 h-5 text-emerald-100" />}
            </button>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 py-8 space-y-8">
          
          {/* PAINEL DE CONTEÚDO */}
          <div className="bg-white dark:bg-stone-900 rounded-2xl shadow-xl overflow-hidden border border-stone-200 dark:border-stone-800 transition-colors duration-300 p-6 md:p-8">
            
            {activeTab !== 'dashboard' && <TabSelector />}

            {/* ==== DASHBOARD INICIAL ==== */}
            {activeTab === 'dashboard' && (
              <div className="animate-in fade-in zoom-in-95 duration-500">
                <div className="text-center mb-10 mt-4">
                  <h2 className="text-2xl md:text-3xl font-bold text-emerald-900 dark:text-emerald-400 mb-3">Bem-vindo(a) ao CalcImob</h2>
                  <p className="text-stone-600 dark:text-stone-400 max-w-xl mx-auto">Sua suíte completa para cálculos contratuais. Escolha uma das ferramentas abaixo para começar.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {/* Card 1 */}
                  <button onClick={() => setActiveTab('penalty')} className="group p-6 rounded-2xl border-2 border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/50 hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-all text-left flex flex-col gap-4">
                     <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-900/50 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                       <CalculatorIcon className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                     </div>
                     <div>
                       <h3 className="text-lg font-bold text-stone-800 dark:text-stone-200 mb-1">Multa Contratual</h3>
                       <p className="text-sm text-stone-500 dark:text-stone-400">Calcule a multa proporcional por rescisão antecipada de acordo com a Lei do Inquilinato.</p>
                     </div>
                  </button>
                  
                  {/* Card 2 */}
                  <button onClick={() => setActiveTab('proportional')} className="group p-6 rounded-2xl border-2 border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/50 hover:border-lime-500 hover:bg-lime-50 dark:hover:bg-lime-900/20 transition-all text-left flex flex-col gap-4">
                     <div className="w-12 h-12 bg-lime-100 dark:bg-lime-900/50 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                       <Coins className="w-6 h-6 text-lime-600 dark:text-lime-400" />
                     </div>
                     <div>
                       <h3 className="text-lg font-bold text-stone-800 dark:text-stone-200 mb-1">Aluguel Proporcional</h3>
                       <p className="text-sm text-stone-500 dark:text-stone-400">Calcule as frações (pro-rata) de entrada ou saída do inquilino utilizando base de 30 ou dias reais.</p>
                     </div>
                  </button>

                  {/* Card 3 */}
                  <button onClick={() => setActiveTab('lateFee')} className="group p-6 rounded-2xl border-2 border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/50 hover:border-amber-500 hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-all text-left flex flex-col gap-4">
                     <div className="w-12 h-12 bg-amber-100 dark:bg-amber-900/50 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                       <ClockAlert className="w-6 h-6 text-amber-600 dark:text-amber-400" />
                     </div>
                     <div>
                       <h3 className="text-lg font-bold text-stone-800 dark:text-stone-200 mb-1">Juros e Multa por Atraso</h3>
                       <p className="text-sm text-stone-500 dark:text-stone-400">Atualize valores de boletos vencidos aplicando juros diários, multas contratuais e correção.</p>
                     </div>
                  </button>

                  {/* Card 4 */}
                  <button onClick={() => setActiveTab('term')} className="group p-6 rounded-2xl border-2 border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/50 hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all text-left flex flex-col gap-4">
                     <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/50 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                       <CalendarDays className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                     </div>
                     <div>
                       <h3 className="text-lg font-bold text-stone-800 dark:text-stone-200 mb-1">Prazo Contratual</h3>
                       <p className="text-sm text-stone-500 dark:text-stone-400">Simule datas futuras, descubra a data final de um contrato e contagem total de dias.</p>
                     </div>
                  </button>

                  {/* Card 5 (Novo) */}
                  <button onClick={() => setActiveTab('statement')} className="group p-6 rounded-2xl border-2 border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/50 hover:border-violet-500 hover:bg-violet-50 dark:hover:bg-violet-900/20 transition-all text-left flex flex-col gap-4 lg:col-span-2">
                     <div className="w-12 h-12 bg-violet-100 dark:bg-violet-900/50 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                       <ScrollText className="w-6 h-6 text-violet-600 dark:text-violet-400" />
                     </div>
                     <div>
                       <h3 className="text-lg font-bold text-stone-800 dark:text-stone-200 mb-1">Demonstrativo de Débitos</h3>
                       <p className="text-sm text-stone-500 dark:text-stone-400">Gere um relatório completo com múltiplos vencimentos, aplicação de juros, multa e honorários e exporte em PDF para envio ao inquilino.</p>
                     </div>
                  </button>
                </div>
              </div>
            )}

            {/* ==== ABA 1: MULTA CONTRATUAL ==== */}
            {activeTab === 'penalty' && (
               <div className="animate-in fade-in duration-500 space-y-8">
               <div>
                 <h2 className="text-xl font-bold text-emerald-900 dark:text-emerald-400 mb-6 border-b border-stone-200 dark:border-stone-800 pb-2">Parâmetros do Contrato</h2>
                 
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                   <InputGroup label="Data de Início" icon={CalendarDays}><input type="date" value={penStartDate} onChange={(e) => setPenStartDate(e.target.value)} className={baseInputClasses} /></InputGroup>
                   <InputGroup label="Data de Término" icon={CalendarDays}><input type="date" value={penEndDate} onChange={(e) => setPenEndDate(e.target.value)} className={baseInputClasses} /></InputGroup>
                   <InputGroup label="Data da Rescisão" icon={AlertCircle}><input type="date" value={penTermDate} onChange={(e) => setPenTermDate(e.target.value)} className={baseInputClasses} /></InputGroup>
                   <InputGroup label="Valor Mensal do Aluguel" icon={DollarSign}><CurrencyInput value={penRentValue} onChange={setPenRentValue} /></InputGroup>
                   <InputGroup label="Multa Contratual (Meses)" icon={FileText}>
                     <select value={penMonthsTotal} onChange={(e) => setPenMonthsTotal(Number(e.target.value))} className={baseInputClasses}>
                       {[1, 2, 3, 4, 5, 6].map(num => <option key={num} value={num}>{num} {num === 1 ? 'mês' : 'meses'}</option>)}
                     </select>
                   </InputGroup>
                 </div>

                 {penError && <div className="mt-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-600 dark:text-red-400 flex items-center gap-3"><AlertCircle className="w-5 h-5 flex-shrink-0" /><p>{penError}</p></div>}

                 <div className="mt-8 flex flex-col sm:flex-row gap-4">
                   <button onClick={handleCalculatePenalty} className="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white py-3.5 rounded-xl font-bold transition-colors flex items-center justify-center gap-2 shadow-lg shadow-emerald-700/20"><CalculatorIcon className="w-5 h-5" /> Calcular Multa</button>
                   <button onClick={handleClearPenalty} className="px-6 py-3.5 rounded-xl border-2 border-stone-300 dark:border-stone-700 text-stone-600 dark:text-stone-300 font-bold hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors flex items-center justify-center gap-2"><RefreshCcw className="w-5 h-5" /> Limpar</button>
                 </div>
               </div>

               {penResult && (
                 <div className="animate-in slide-in-from-bottom-4 duration-500 bg-emerald-50 dark:bg-emerald-900/10 border border-emerald-200 dark:border-emerald-800/50 rounded-2xl p-6 md:p-8 mt-8 shadow-inner">
                   <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                     <h3 className="text-2xl font-bold text-emerald-900 dark:text-emerald-400 flex items-center gap-2"><CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-500" /> Resultado</h3>
                     <div className="flex gap-3 w-full md:w-auto">
                        <button onClick={copyPenaltyText} className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-4 py-2 rounded-lg font-semibold hover:bg-stone-50 dark:hover:bg-stone-700 transition-colors">{copied === 'penalty' ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}{copied === 'penalty' ? 'Copiado!' : 'Copiar'}</button>
                       <button onClick={exportPenaltyPDF} className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-lime-700 hover:bg-lime-800 text-white px-4 py-2 rounded-lg font-semibold shadow-md transition-colors"><Download className="w-4 h-4" /> PDF</button>
                     </div>
                   </div>

                   <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                     <div className="bg-white dark:bg-stone-800 p-4 rounded-xl border border-stone-200 dark:border-stone-700 text-center"><p className="text-sm text-stone-500 dark:text-stone-400 font-medium">Prazo Total</p><p className="text-2xl font-bold text-stone-800 dark:text-stone-100">{penResult.totalMonths} meses</p></div>
                     <div className="bg-white dark:bg-stone-800 p-4 rounded-xl border border-stone-200 dark:border-stone-700 text-center"><p className="text-sm text-stone-500 dark:text-stone-400 font-medium">Cumpridos</p><p className="text-2xl font-bold text-stone-800 dark:text-stone-100">{penResult.fulfilledMonths} meses</p></div>
                     <div className="bg-white dark:bg-stone-800 p-4 rounded-xl border border-stone-200 dark:border-stone-700 text-center"><p className="text-sm text-stone-500 dark:text-stone-400 font-medium">Restantes</p><p className="text-2xl font-bold text-stone-800 dark:text-stone-100">{penResult.remainingMonths} meses</p></div>
                   </div>

                   <div className="bg-white dark:bg-stone-800 rounded-xl p-6 border border-stone-200 dark:border-stone-700 space-y-4">
                      <div className="flex justify-between items-center pb-4 border-b border-stone-100 dark:border-stone-700"><span className="text-stone-600 dark:text-stone-400 font-medium">Multa Integral Prevista:</span><span className="text-lg font-bold text-stone-800 dark:text-stone-200">{formatCurrency(penResult.integralPenalty)}</span></div>
                      <div className="pt-2 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                        <div><span className="text-sm font-bold text-emerald-800 dark:text-emerald-400 block mb-1">MULTA PROPORCIONAL</span><span className="text-xs text-stone-500 dark:text-stone-400 italic">Fórmula: (Integral ÷ Prazo) × Restantes</span></div>
                        <span className="text-3xl md:text-4xl font-black text-lime-700 dark:text-lime-500 tracking-tight">{formatCurrency(penResult.proportionalPenalty)}</span>
                      </div>
                   </div>

                   {/* Gemini AI Panel */}
                   <div className="mt-8 border-t border-emerald-200 dark:border-emerald-800/50 pt-8 animate-in fade-in">
                     <div className="flex items-center gap-2 mb-4">
                       <div className="p-1.5 bg-amber-100 dark:bg-amber-900/30 rounded-md"><Sparkles className="w-5 h-5 text-amber-500" /></div>
                       <h4 className="text-xl font-bold text-emerald-900 dark:text-emerald-400">Assistente Inteligente</h4>
                     </div>
                     <div className="flex flex-col sm:flex-row gap-3">
                       <button onClick={handleGenerateMessage} disabled={isGenerating} className="flex-1 bg-gradient-to-r from-emerald-600 to-teal-600 text-white py-3 px-4 rounded-xl font-semibold flex items-center justify-center gap-2 disabled:opacity-70">{isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageSquareText className="w-4 h-4" />} Explicar ao Inquilino</button>
                       <button onClick={handleGenerateDraft} disabled={isGenerating} className="flex-1 bg-stone-800 text-white py-3 px-4 rounded-xl font-semibold flex items-center justify-center gap-2 disabled:opacity-70">{isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSignature className="w-4 h-4" />} Cláusula de Distrato</button>
                     </div>
                     {llmError && <div className="mt-4 p-4 bg-red-50 text-red-600 rounded-xl text-sm flex gap-3">{llmError}</div>}
                     {llmResult && (
                       <div className="mt-6 bg-white dark:bg-stone-800 rounded-xl p-6 border border-amber-200 relative group animate-in fade-in">
                         <button onClick={() => handleCopy(llmResult, 'llm')} className="absolute top-4 right-4 p-2 bg-stone-100 rounded-lg text-stone-600">{copied === 'llm' ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}</button>
                         <h5 className="text-xs font-bold text-amber-600 uppercase mb-3">Resultado Gerado:</h5>
                         <div className="prose prose-sm dark:prose-invert whitespace-pre-wrap">{llmResult}</div>
                       </div>
                     )}
                   </div>
                 </div>
               )}
             </div>
            )}

            {/* ==== ABA 2: PRAZO CONTRATUAL ==== */}
            {activeTab === 'term' && (
              <div className="animate-in fade-in duration-500 space-y-8">
                <div>
                  <h2 className="text-xl font-bold text-emerald-900 dark:text-emerald-400 mb-6 border-b border-stone-200 dark:border-stone-800 pb-2">Simulador de Prazo</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl">
                    <InputGroup label="Data de Início" icon={CalendarDays}><input type="date" value={termStartDate} onChange={(e) => setTermStartDate(e.target.value)} className={baseInputClasses} /></InputGroup>
                    <InputGroup label="Quantidade de Meses" icon={FileText}><div className="relative"><input type="number" min="1" value={termDuration} onChange={(e) => setTermDuration(Number(e.target.value))} className={baseInputClasses} /><span className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 font-medium">meses</span></div></InputGroup>
                  </div>
                  <div className="flex gap-2 mt-4 max-w-2xl">
                     {[12, 24, 30, 36, 48, 60].map(m => (
                       <button key={m} onClick={() => setTermDuration(m)} className={`px-3 py-1.5 rounded-lg text-sm font-medium ${termDuration === m ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-stone-100 text-stone-600 border-transparent hover:bg-stone-200'} border`}>{m}m</button>
                     ))}
                  </div>

                  {termError && <div className="mt-6 p-4 bg-red-50 text-red-600 rounded-xl flex items-center gap-3"><AlertCircle className="w-5 h-5" /><p>{termError}</p></div>}

                  <div className="mt-8 flex flex-col sm:flex-row gap-4 max-w-2xl">
                    <button onClick={handleCalculateTerm} className="flex-1 bg-emerald-700 text-white py-3.5 rounded-xl font-bold flex justify-center gap-2 shadow-lg"><CalculatorIcon className="w-5 h-5" /> Calcular Prazo</button>
                    <button onClick={handleClearTerm} className="px-6 py-3.5 rounded-xl border-2 border-stone-300 text-stone-600 font-bold hover:bg-stone-100 flex justify-center gap-2"><RefreshCcw className="w-5 h-5" /> Limpar</button>
                  </div>
                </div>

                {termResult && (
                  <div className="animate-in slide-in-from-bottom-4 duration-500 bg-emerald-50 dark:bg-emerald-900/10 border border-emerald-200 dark:border-emerald-800/50 rounded-2xl p-6 mt-8 max-w-3xl">
                    <div className="flex justify-between items-center mb-6">
                      <h3 className="text-2xl font-bold text-emerald-900 flex items-center gap-2"><CalendarDays className="w-6 h-6" /> Resultado</h3>
                      <button onClick={copyTermText} className="flex items-center gap-2 bg-white px-4 py-2 rounded-lg font-semibold hover:bg-stone-50 border">{copied === 'term' ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />} Copiar</button>
                    </div>

                    <div className="flex items-center justify-center gap-8 bg-white dark:bg-stone-800 rounded-xl p-6 border mb-6">
                       <div className="text-center"><p className="text-sm font-medium mb-1">Início</p><p className="text-2xl font-bold">{formatDate(termResult.startDate)}</p></div>
                       <ArrowRight className="w-6 h-6 text-emerald-500" />
                       <div className="text-center"><p className="text-sm font-medium mb-1">Término</p><p className="text-3xl font-black text-lime-700">{formatDate(termResult.endDate)}</p></div>
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                       <div className="bg-stone-100 p-4 rounded-lg text-center"><span className="block text-xl font-bold">{termResult.totalDays}</span><span className="text-xs uppercase">Dias Totais</span></div>
                       <div className="bg-stone-100 p-4 rounded-lg text-center"><span className="block text-xl font-bold">{termResult.termMonths}</span><span className="text-xs uppercase">Meses Totais</span></div>
                       <div className="bg-stone-100 p-4 rounded-lg text-center"><span className="block text-xl font-bold">{termResult.years}a {termResult.remainingM}m</span><span className="text-xs uppercase">Anos e Meses</span></div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ==== ABA 3: ALUGUEL PROPORCIONAL ==== */}
            {activeTab === 'proportional' && (
              <div className="animate-in fade-in duration-500 space-y-8">
                <div>
                  <h2 className="text-xl font-bold text-lime-700 dark:text-lime-500 mb-6 border-b border-stone-200 dark:border-stone-800 pb-2">Aluguel Proporcional (Pro-Rata)</h2>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <InputGroup label="Valor Mensal do Aluguel" icon={DollarSign}><CurrencyInput value={propRentValue} onChange={setPropRentValue} /></InputGroup>
                    <InputGroup label="Início da Ocupação" icon={CalendarDays}><input type="date" value={propStartDate} onChange={(e) => setPropStartDate(e.target.value)} className={baseInputClasses} /></InputGroup>
                    <InputGroup label="Fim do Período" icon={CalendarDays}><input type="date" value={propEndDate} onChange={(e) => setPropEndDate(e.target.value)} className={baseInputClasses} /></InputGroup>
                    <InputGroup label="Método de Cálculo" icon={Percent}>
                      <select value={propMethod} onChange={(e) => setPropMethod(e.target.value as '30days'|'realDays')} className={baseInputClasses}>
                        <option value="30days">Base de 30 dias</option>
                        <option value="realDays">Dias reais do mês</option>
                      </select>
                    </InputGroup>
                  </div>

                  {propError && <div className="mt-6 p-4 bg-red-50 text-red-600 rounded-xl flex items-center gap-3"><AlertCircle className="w-5 h-5" /><p>{propError}</p></div>}

                  <div className="mt-8 flex flex-col sm:flex-row gap-4">
                    <button onClick={handleCalculateProp} className="flex-1 bg-lime-700 hover:bg-lime-800 text-white py-3.5 rounded-xl font-bold flex justify-center gap-2 shadow-lg shadow-lime-700/20"><CalculatorIcon className="w-5 h-5" /> Calcular Proporcional</button>
                    <button onClick={handleClearProp} className="px-6 py-3.5 rounded-xl border-2 border-stone-300 text-stone-600 font-bold hover:bg-stone-100 flex justify-center gap-2"><RefreshCcw className="w-5 h-5" /> Limpar</button>
                  </div>
                </div>

                {propResult && (
                  <div className="animate-in slide-in-from-bottom-4 duration-500 bg-lime-50 dark:bg-lime-900/10 border border-lime-200 dark:border-lime-800/50 rounded-2xl p-6 md:p-8 mt-8 shadow-inner">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                      <h3 className="text-2xl font-bold text-lime-800 dark:text-lime-400 flex items-center gap-2"><CheckCircle2 className="w-6 h-6 text-lime-600" /> Resumo do Proporcional</h3>
                      <div className="flex gap-3 w-full md:w-auto">
                         <button onClick={copyPropText} className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-white border px-4 py-2 rounded-lg font-semibold">{copied === 'proportional' ? <CheckCircle2 className="w-4 h-4 text-lime-500" /> : <Copy className="w-4 h-4" />} Copiar</button>
                        <button onClick={exportPropPDF} className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-emerald-700 text-white px-4 py-2 rounded-lg font-semibold"><Download className="w-4 h-4" /> PDF</button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                      <div className="bg-white dark:bg-stone-800 p-4 rounded-xl border text-center"><p className="text-xs text-stone-500 font-medium uppercase">Aluguel Base</p><p className="text-lg font-bold">{formatCurrency(propResult.rentValue)}</p></div>
                      <div className="bg-white dark:bg-stone-800 p-4 rounded-xl border text-center"><p className="text-xs text-stone-500 font-medium uppercase">Dias Ocupados</p><p className="text-lg font-bold">{propResult.daysOccupied}</p></div>
                      <div className="bg-white dark:bg-stone-800 p-4 rounded-xl border text-center"><p className="text-xs text-stone-500 font-medium uppercase">Valor Diário</p><p className="text-lg font-bold">{formatCurrency(propResult.dailyValue)}</p></div>
                      <div className="bg-white dark:bg-stone-800 p-4 rounded-xl border text-center"><p className="text-xs text-stone-500 font-medium uppercase">Base de Cálculo</p><p className="text-lg font-bold">{propResult.method === '30days' ? '30 dias' : 'Dias Reais'}</p></div>
                    </div>

                    <div className="bg-white dark:bg-stone-800 rounded-xl p-6 border flex justify-between items-center gap-4">
                      <div><span className="text-sm font-bold text-lime-800 block mb-1">PROPORCIONAL A COBRAR</span><span className="text-xs text-stone-500 italic">Valor Diário × Dias Ocupados</span></div>
                      <span className="text-3xl md:text-4xl font-black text-emerald-700">{formatCurrency(propResult.proportionalValue)}</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ==== ABA 4: JUROS E MULTA ==== */}
            {activeTab === 'lateFee' && (
              <div className="animate-in fade-in duration-500 space-y-8">
                <div>
                  <h2 className="text-xl font-bold text-amber-700 dark:text-amber-500 mb-6 border-b border-stone-200 dark:border-stone-800 pb-2">Juros e Multa por Atraso</h2>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                    <InputGroup label="Valor Original" icon={DollarSign}><CurrencyInput value={lateRentValue} onChange={setLateRentValue} /></InputGroup>
                    <InputGroup label="Data Vencimento" icon={CalendarDays}><input type="date" value={lateDueDate} onChange={(e) => setLateDueDate(e.target.value)} className={baseInputClasses} /></InputGroup>
                    <InputGroup label="Data Pagamento" icon={CalendarDays}><input type="date" value={latePayDate} onChange={(e) => setLatePayDate(e.target.value)} className={baseInputClasses} /></InputGroup>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6 bg-stone-50 dark:bg-stone-800/30 p-6 rounded-2xl border border-stone-200 dark:border-stone-800">
                    <InputGroup label="Multa Contratual (%)" icon={Percent}><PercentageInput value={latePenaltyPct} onChange={setLatePenaltyPct} /></InputGroup>
                    <InputGroup label="Juros Mensal (%)" icon={Percent}><PercentageInput value={lateInterestPct} onChange={setLateInterestPct} /></InputGroup>
                    
                    <div className="flex flex-col space-y-1.5 w-full">
                       <label className="text-sm font-semibold text-stone-700 dark:text-stone-300 flex items-center justify-between">
                         <span className="flex items-center gap-2"><DollarSign className="w-4 h-4 text-emerald-600"/> Correção Adicional?</span>
                         <input type="checkbox" checked={lateHasCorrection} onChange={(e) => setLateHasCorrection(e.target.checked)} className="w-4 h-4 accent-emerald-600"/>
                       </label>
                       {lateHasCorrection ? (
                         <CurrencyInput value={lateCorrectionValue} onChange={setLateCorrectionValue} />
                       ) : (
                         <div className="h-[46px] flex items-center px-4 bg-stone-100 dark:bg-stone-800 text-stone-400 rounded-lg border border-transparent text-sm">Sem correção</div>
                       )}
                    </div>
                  </div>

                  {lateError && <div className="p-4 bg-red-50 text-red-600 rounded-xl flex items-center gap-3"><AlertCircle className="w-5 h-5" /><p>{lateError}</p></div>}

                  <div className="mt-8 flex flex-col sm:flex-row gap-4">
                    <button onClick={handleCalculateLate} className="flex-1 bg-amber-600 hover:bg-amber-700 text-white py-3.5 rounded-xl font-bold flex justify-center gap-2 shadow-lg shadow-amber-700/20"><CalculatorIcon className="w-5 h-5" /> Calcular Atraso</button>
                    <button onClick={handleClearLate} className="px-6 py-3.5 rounded-xl border-2 border-stone-300 text-stone-600 font-bold hover:bg-stone-100 flex justify-center gap-2"><RefreshCcw className="w-5 h-5" /> Limpar</button>
                  </div>
                </div>

                {lateResult && (
                  <div className="animate-in slide-in-from-bottom-4 duration-500 bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/50 rounded-2xl p-6 md:p-8 mt-8 shadow-inner">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                      <h3 className="text-2xl font-bold text-amber-900 dark:text-amber-500 flex items-center gap-2"><ClockAlert className="w-6 h-6" /> Detalhamento do Débito</h3>
                      <div className="flex gap-3 w-full md:w-auto">
                         <button onClick={copyLateText} className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-white border px-4 py-2 rounded-lg font-semibold">{copied === 'lateFee' ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />} Copiar</button>
                        <button onClick={exportLatePDF} className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-amber-700 text-white px-4 py-2 rounded-lg font-semibold"><Download className="w-4 h-4" /> PDF</button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
                      <div className="bg-white p-4 rounded-xl border"><p className="text-sm font-medium text-stone-500">Valor Original</p><p className="text-lg font-bold text-stone-800">{formatCurrency(lateResult.rentValue)}</p></div>
                      <div className="bg-red-50 p-4 rounded-xl border border-red-100"><p className="text-sm font-medium text-red-600">Atraso</p><p className="text-lg font-bold text-red-800">{lateResult.daysLate} dias</p></div>
                      <div className="bg-amber-100 p-4 rounded-xl border border-amber-200"><p className="text-sm font-medium text-amber-700">Multa ({lateResult.penaltyPct}%)</p><p className="text-lg font-bold text-amber-900">{formatCurrency(lateResult.penaltyValue)}</p></div>
                      <div className="bg-orange-100 p-4 rounded-xl border border-orange-200"><p className="text-sm font-medium text-orange-700">Juros ({lateResult.interestPct}%/m)</p><p className="text-lg font-bold text-orange-900">{formatCurrency(lateResult.interestValue)}</p></div>
                    </div>

                    <div className="bg-white rounded-xl p-6 border flex justify-between items-center">
                      <div><span className="text-sm font-bold text-amber-900 block mb-1">TOTAL ATUALIZADO</span><span className="text-xs text-stone-500">Composição de taxas e débitos.</span></div>
                      <span className="text-3xl md:text-4xl font-black text-amber-600">{formatCurrency(lateResult.totalValue)}</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ==== ABA 5: DEMONSTRATIVO DE DÉBITOS ==== */}
            {activeTab === 'statement' && (
               <div className="animate-in fade-in duration-500 space-y-8">
                 <div>
                   <h2 className="text-xl font-bold text-violet-900 dark:text-violet-400 mb-6 border-b border-stone-200 dark:border-stone-800 pb-2">Demonstrativo de Débitos</h2>
                   
                   {/* Seção 1: Dados Cadastrais */}
                   <div className="bg-stone-50 dark:bg-stone-800/30 p-5 md:p-6 rounded-2xl border border-stone-200 dark:border-stone-800 mb-8 space-y-6">
                     <h3 className="text-sm font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">1. Informações Básicas</h3>
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                       <InputGroup label="Locatário" icon={FileSignature}>
                         <input type="text" placeholder="Nome do Inquilino" value={stmtTenant} onChange={e => setStmtTenant(e.target.value)} className={baseInputClasses} />
                       </InputGroup>
                       <InputGroup label="Proprietário (Locador)" icon={Building2}>
                         <input type="text" placeholder="Nome do Proprietário" value={stmtLandlord} onChange={e => setStmtLandlord(e.target.value)} className={baseInputClasses} />
                       </InputGroup>
                       <InputGroup label="Endereço do Imóvel" icon={MapPin}>
                         <input type="text" placeholder="Ex: Rua das Flores, 123" value={stmtAddress} onChange={e => setStmtAddress(e.target.value)} className={baseInputClasses} />
                       </InputGroup>
                       <div className="grid grid-cols-2 gap-4">
                          <InputGroup label="Contrato Nº" icon={FileDigit}>
                            <input type="text" placeholder="Opcional" value={stmtContract} onChange={e => setStmtContract(e.target.value)} className={baseInputClasses} />
                          </InputGroup>
                          <InputGroup label="Data Emissão" icon={CalendarDays}>
                            <input type="date" value={stmtEmission} onChange={e => setStmtEmission(e.target.value)} className={baseInputClasses} />
                          </InputGroup>
                       </div>
                     </div>
                   </div>

                   {/* Seção 2: Parâmetros */}
                   <div className="bg-stone-50 dark:bg-stone-800/30 p-5 md:p-6 rounded-2xl border border-stone-200 dark:border-stone-800 mb-8 space-y-6">
                     <h3 className="text-sm font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">2. Parâmetros Financeiros</h3>
                     <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                       <InputGroup label="Multa" icon={Percent}><PercentageInput value={stmtPenaltyPct} onChange={setStmtPenaltyPct} /></InputGroup>
                       <InputGroup label="Juros / mês" icon={Percent}><PercentageInput value={stmtInterestPct} onChange={setStmtInterestPct} /></InputGroup>
                       <InputGroup label="Honorários" icon={Percent}><PercentageInput value={stmtLawyerPct} onChange={setStmtLawyerPct} /></InputGroup>
                       <InputGroup label="Correção (R$)" icon={DollarSign}><CurrencyInput value={stmtCorrection} onChange={setStmtCorrection} /></InputGroup>
                       <InputGroup label="Custas (R$)" icon={DollarSign}><CurrencyInput value={stmtAdminCosts} onChange={setStmtAdminCosts} /></InputGroup>
                     </div>
                   </div>

                   {/* Seção 3: Adicionar Débitos */}
                   <div className="bg-white dark:bg-stone-900 p-5 md:p-6 rounded-2xl border-2 border-dashed border-stone-200 dark:border-stone-700 mb-8">
                     <h3 className="text-sm font-bold uppercase tracking-wider text-violet-700 dark:text-violet-400 mb-4 flex items-center gap-2"><Receipt className="w-4 h-4"/> 3. Lançamento de Débitos</h3>
                     <div className="flex flex-col md:flex-row gap-4 items-end">
                       <div className="flex-grow">
                         <InputGroup label="Descrição do Lançamento">
                           <input type="text" placeholder="Ex: Aluguel 05/2023, IPTU..." value={newDebitDesc} onChange={e => setNewDebitDesc(e.target.value)} className={baseInputClasses} />
                         </InputGroup>
                       </div>
                       <div className="w-full md:w-40">
                         <InputGroup label="Vencimento">
                           <input type="date" value={newDebitDue} onChange={e => setNewDebitDue(e.target.value)} className={baseInputClasses} />
                         </InputGroup>
                       </div>
                       <div className="w-full md:w-48">
                         <InputGroup label="Valor Original">
                           <CurrencyInput value={newDebitValue} onChange={setNewDebitValue} />
                         </InputGroup>
                       </div>
                       <button onClick={handleAddDebit} disabled={!newDebitDesc || !newDebitDue || !newDebitValue} className="w-full md:w-auto px-6 py-2.5 bg-violet-600 hover:bg-violet-700 text-white rounded-lg font-bold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors h-[46px] mt-1.5 md:mt-0">
                         <Plus className="w-5 h-5" /> Lançar
                       </button>
                     </div>
                   </div>

                   {/* Lista de Débitos */}
                   {stmtDebits.length > 0 && (
                     <div className="mb-8 animate-in slide-in-from-bottom-2">
                       <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-700">
                         <table className="w-full text-sm text-left">
                           <thead className="bg-stone-100 dark:bg-stone-800/80 text-stone-600 dark:text-stone-300 font-semibold uppercase text-xs">
                             <tr>
                               <th className="px-4 py-3">Descrição</th>
                               <th className="px-4 py-3 text-center">Vencimento</th>
                               <th className="px-4 py-3 text-right">Original</th>
                               <th className="px-4 py-3 text-center">Dias</th>
                               <th className="px-4 py-3 text-right text-amber-600">Multa</th>
                               <th className="px-4 py-3 text-right text-orange-600">Juros</th>
                               <th className="px-4 py-3 text-right font-bold text-violet-700">Atualizado</th>
                               <th className="px-4 py-3 text-center">Ações</th>
                             </tr>
                           </thead>
                           <tbody className="divide-y divide-stone-200 dark:divide-stone-700">
                             {calculatedDebits.map(d => (
                               <tr key={d.id} className="bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800/50">
                                 <td className="px-4 py-3 font-medium">{d.description}</td>
                                 <td className="px-4 py-3 text-center">{formatDate(parseISO(d.dueDate))}</td>
                                 <td className="px-4 py-3 text-right">{formatCurrency(d.value)}</td>
                                 <td className="px-4 py-3 text-center">{d.daysLate}</td>
                                 <td className="px-4 py-3 text-right text-amber-600">{formatCurrency(d.penalty)}</td>
                                 <td className="px-4 py-3 text-right text-orange-600">{formatCurrency(d.interest)}</td>
                                 <td className="px-4 py-3 text-right font-bold text-violet-700">{formatCurrency(d.updated)}</td>
                                 <td className="px-4 py-3 text-center">
                                   <button onClick={() => removeDebit(d.id)} className="p-1.5 text-stone-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"><Trash2 className="w-4 h-4" /></button>
                                 </td>
                               </tr>
                             ))}
                           </tbody>
                         </table>
                       </div>

                       {/* Resumo Financeiro */}
                       <div className="mt-6 flex flex-col lg:flex-row gap-6">
                         <div className="flex-1">
                           <InputGroup label="Observações de Cobrança">
                             <textarea 
                               rows={4} 
                               value={stmtNotes} 
                               onChange={e => setStmtNotes(e.target.value)} 
                               className={`${baseInputClasses} resize-none`}
                               placeholder="Texto adicional para o rodapé do demonstrativo..."
                             />
                           </InputGroup>
                         </div>
                         <div className="lg:w-80 bg-violet-50 dark:bg-violet-900/10 p-5 rounded-2xl border border-violet-200 dark:border-violet-800 space-y-3">
                           <div className="flex justify-between text-sm text-stone-600 dark:text-stone-400"><span>Original:</span> <span className="font-semibold">{formatCurrency(stmtTotalOriginal)}</span></div>
                           <div className="flex justify-between text-sm text-stone-600 dark:text-stone-400"><span>Multas:</span> <span className="font-semibold text-amber-600">{formatCurrency(stmtTotalPenalty)}</span></div>
                           <div className="flex justify-between text-sm text-stone-600 dark:text-stone-400"><span>Juros:</span> <span className="font-semibold text-orange-600">{formatCurrency(stmtTotalInterest)}</span></div>
                           {stmtCorrection > 0 && <div className="flex justify-between text-sm text-stone-600 dark:text-stone-400"><span>Correção:</span> <span className="font-semibold">{formatCurrency(stmtCorrection)}</span></div>}
                           {stmtLawyerFees > 0 && <div className="flex justify-between text-sm text-stone-600 dark:text-stone-400"><span>Honorários:</span> <span className="font-semibold text-blue-600">{formatCurrency(stmtLawyerFees)}</span></div>}
                           {stmtAdminCosts > 0 && <div className="flex justify-between text-sm text-stone-600 dark:text-stone-400"><span>Custas:</span> <span className="font-semibold">{formatCurrency(stmtAdminCosts)}</span></div>}
                           
                           <div className="pt-3 border-t border-violet-200 dark:border-violet-800 flex justify-between items-center">
                             <span className="font-bold text-violet-900 dark:text-violet-400">TOTAL:</span>
                             <span className="text-2xl font-black text-violet-700 dark:text-violet-500">{formatCurrency(stmtGrandTotal)}</span>
                           </div>
                         </div>
                       </div>
                       
                       {/* Ações Finais */}
                       <div className="mt-8 pt-6 border-t border-stone-200 dark:border-stone-800 flex flex-wrap gap-3 justify-end">
                         <button onClick={handleClearStatement} className="px-5 py-2.5 rounded-lg border border-stone-300 text-stone-600 font-semibold hover:bg-stone-100 flex items-center gap-2"><RefreshCcw className="w-4 h-4" /> Limpar</button>
                         <button onClick={copyStatementText} className="px-5 py-2.5 rounded-lg bg-white border border-stone-300 font-semibold flex items-center gap-2 hover:bg-stone-50">{copied === 'statement' ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />} Copiar</button>
                         <button onClick={shareStatement} className="px-5 py-2.5 rounded-lg bg-blue-600 text-white font-semibold flex items-center gap-2 hover:bg-blue-700 shadow-sm"><Share2 className="w-4 h-4" /> Enviar</button>
                         <button onClick={exportStatementPDF} className="px-6 py-2.5 rounded-lg bg-violet-700 text-white font-semibold flex items-center gap-2 hover:bg-violet-800 shadow-md"><Printer className="w-4 h-4" /> Gerar PDF</button>
                       </div>
                     </div>
                   )}
                 </div>
               </div>
            )}

          </div>

          {/* SESSÃO DE HISTÓRICO */}
          {history.length > 0 && activeTab !== 'dashboard' && (
            <div className="bg-white dark:bg-stone-900 rounded-2xl shadow-md border border-stone-200 dark:border-stone-800 p-6 md:p-8 animate-in fade-in duration-700">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-emerald-900 dark:text-emerald-400 flex items-center gap-2"><HistoryIcon className="w-5 h-5" />Últimos Cálculos</h3>
                <button onClick={clearHistory} className="text-sm font-semibold text-red-500 hover:text-red-700 flex items-center gap-1 transition-colors"><Trash2 className="w-4 h-4" /> Limpar</button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {history.map(item => (
                  <div key={item.id} className="p-4 rounded-xl border border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/50 flex flex-col gap-2 hover:border-emerald-200 transition-colors">
                    <div className="flex justify-between items-center">
                      <span className={`text-[10px] font-bold px-2 py-1 rounded-md uppercase tracking-wider
                        ${item.type === 'penalty' ? 'bg-emerald-100 text-emerald-700' : 
                          item.type === 'term' ? 'bg-blue-100 text-blue-700' : 
                          item.type === 'proportional' ? 'bg-lime-100 text-lime-700' : 
                          'bg-amber-100 text-amber-700'}`}>
                        {item.type === 'penalty' ? 'Multa' : item.type === 'term' ? 'Prazo' : item.type === 'proportional' ? 'Pro-rata' : 'Atraso'}
                      </span>
                      <span className="text-xs text-stone-400 font-medium">{format(parseISO(item.timestamp), "dd/MM HH:mm")}</span>
                    </div>
                    <p className="font-bold text-stone-800 dark:text-stone-200 text-sm mt-1">{item.summary}</p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">{item.details}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

        </main>
      </div>
    </div>
  );
}
