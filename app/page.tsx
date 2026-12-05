'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'

type StaffProfile = {
  id: string
  full_name: string
  pin_code: string
  role: 'cashier' | 'manager' | 'owner'
}

type AttendanceRecord = {
  id: string
  staff_id: string | null
  staff_name: string
  role: string
  clock_in: string
  clock_out: string | null
  note: string | null
  date_key: string
}

type Product = {
  id: string
  name: string
  category: string
  variant_info: string | null
  hpp: number
  selling_price: number
  is_available: boolean
}

type Shift = {
  id: string
  staff_name: string
  shift_label: string | null
  opening_cash: number
  closing_cash?: number | null
  clock_in: string
  clock_out?: string | null
  status: 'open' | 'closed'
}

type CartItem = {
  lineId: string
  product: Product
  selectedVariant: string
  unitPrice: number
  note: string
  qty: number
  served?: boolean
}

type OrderRow = {
  id: string
  order_number: string
  cashier_name: string | null
  customer_name?: string | null
  customer_phone?: string | null
  member_id?: string | null
  status?: 'open' | 'paid' | 'cancelled'
  event_name?: string | null
  subtotal?: number | null
  discount?: number | null
  total_amount: number
  total_hpp: number
  payment_method: string
  amount_paid?: number | null
  change_amount?: number | null
  created_at: string
}

type ReceiptItem = {
  id?: string
  order_id?: string
  product_name: string
  qty: number
  unit_price: number
  line_total: number
  notes?: string | null
  served?: boolean
}

type ReceiptData = {
  order: OrderRow
  items: ReceiptItem[]
  memberVisitCount?: number
  rewardUnlocked?: boolean
}

type OpenBillRecord = {
  id: string
  bill_label: string
  customer_name: string
  customer_phone: string
  member_id: string | null
  discount_percent: number
  items: CartItem[]
  created_at: string
}

type MemberRecord = {
  id: string
  name: string | null
  phone: string
  visit_count: number
  total_spend: number
  created_at?: string
}

type MemberPromoConfig = {
  enabled: boolean
  targetCount: number
  discountPercent: number
  discountNominal: number
  mode: 'percent' | 'nominal'
}

type PurchaseRow = {
  id: string
  item_name: string
  category: string
  quantity: number
  unit: string
  total_cost: number
  purchase_date: string
  created_at?: string
}

type CafeEvent = {
  id: string
  name: string
  discount_percent: number
  description: string | null
  is_active: boolean
}

type AppSettings = {
  id: number
  cafe_name: string
  logo_url: string | null
  theme_preset: string
  accent_color: string
  bg_color: string
  card_color: string
  active_event_id: string | null
  receipt_width: '58mm' | '80mm'
  receipt_address: string | null
  receipt_footer: string
  show_logo_on_receipt: boolean
}

type ReportRangePreset = 'all' | 'last_month' | 'last_8_months' | 'custom'

type MonthlyBalanceRow = {
  monthKey: string
  monthLabel: string
  orderCount: number
  grossSales: number
  totalHpp: number
  grossProfit: number
  totalPurchases: number
  netCashFlow: number
}

const DEFAULT_OPERATIONAL_USER: StaffProfile = {
  id: 'ops-default',
  full_name: 'Operasional Harian',
  pin_code: '0000',
  role: 'cashier',
}

const THEME_PRESETS = [
  {
    key: 'cream-brown',
    label: 'Cream & Espresso Coklat',
    accent: '#e6d5c1',
    bg: '#16110e',
    card: '#241c17',
  },
  {
    key: 'latte-caramel',
    label: 'Warm Latte & Caramel',
    accent: '#e8c396',
    bg: '#19130f',
    card: '#292019',
  },
  {
    key: 'mocha-monochrome',
    label: 'Dark Roast Mocha',
    accent: '#d6c7b8',
    bg: '#110e0c',
    card: '#1f1a17',
  },
  {
    key: 'industrial',
    label: 'Industrial Monochrome',
    accent: '#e4e4e7',
    bg: '#09090b',
    card: '#18181b',
  },
]

const DEFAULT_SETTINGS: AppSettings = {
  id: 1,
  cafe_name: 'NISKARA COFFEE',
  logo_url: null,
  theme_preset: 'cream-brown',
  accent_color: '#e6d5c1',
  bg_color: '#16110e',
  card_color: '#241c17',
  active_event_id: null,
  receipt_width: '58mm',
  receipt_address: 'Kota Metro, Lampung',
  receipt_footer: 'Terima kasih atas kunjungan Anda!',
  show_logo_on_receipt: true,
}

const DEFAULT_MEMBER_PROMO: MemberPromoConfig = {
  enabled: true,
  targetCount: 10,
  discountPercent: 10,
  discountNominal: 10000,
  mode: 'percent',
}

const formatRupiah = (amount: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount || 0)

const formatThousandsInput = (raw: string | number): string => {
  const digits = String(raw ?? '').replace(/\D/g, '')
  if (!digits) return ''
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

const parseThousandsInput = (formatted: string): number => {
  const digits = String(formatted ?? '').replace(/\D/g, '')
  return digits ? Number(digits) : 0
}

const formatDateTime = (isoString: string) => {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

const formatTimeOnly = (isoString: string) => {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

const toLocalDateKey = (date: Date) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const getDurationMinutes = (startIso: string, endIso: string | null | undefined): number => {
  const start = new Date(startIso).getTime()
  const end = endIso ? new Date(endIso).getTime() : Date.now()
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0
  return Math.floor((end - start) / 60000)
}

const formatMinutesLabel = (totalMinutes: number): string => {
  if (totalMinutes <= 0) return '0m'
  const hours = Math.floor(totalMinutes / 60)
  const mins = totalMinutes % 60
  return hours > 0 ? `${hours}j ${mins}m` : `${mins}m`
}

const formatWorkDuration = (startIso: string, endIso: string | null | undefined) => {
  const mins = getDurationMinutes(startIso, endIso)
  return mins > 0 ? formatMinutesLabel(mins) : '-'
}

const normalizeWaPhone = (raw: string): string => {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('62')) return digits
  if (digits.startsWith('0')) return `62${digits.slice(1)}`
  return `62${digits}`
}

const getReportDateRange = (
  preset: ReportRangePreset,
  customStart: string,
  customEnd: string,
  now?: Date
): { startDate: Date | null; endDate: Date | null; label: string } => {
  const baseDate = now ?? new Date(0)

  if (preset === 'last_month') {
    const start = new Date(baseDate.getFullYear(), baseDate.getMonth() - 1, 1, 0, 0, 0, 0)
    const end = new Date(baseDate.getFullYear(), baseDate.getMonth(), 0, 23, 59, 59, 999)
    const monthLabel = start.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
    return { startDate: start, endDate: end, label: `Bulan Kemarin (${monthLabel})` }
  }

  if (preset === 'last_8_months') {
    const start = new Date(baseDate.getFullYear(), baseDate.getMonth() - 8, baseDate.getDate(), 0, 0, 0, 0)
    const end = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), 23, 59, 59, 999)
    return { startDate: start, endDate: end, label: '8 Bulan Terakhir' }
  }

  if (preset === 'custom') {
    const start = customStart ? new Date(`${customStart}T00:00:00`) : null
    const end = customEnd ? new Date(`${customEnd}T23:59:59.999`) : null
    return {
      startDate: start && !Number.isNaN(start.getTime()) ? start : null,
      endDate: end && !Number.isNaN(end.getTime()) ? end : null,
      label:
        customStart || customEnd
          ? `Periode ${customStart || 'Awal'} s/d ${customEnd || 'Sekarang'}`
          : 'Rentang Tanggal Custom',
    }
  }

  return { startDate: null, endDate: null, label: 'Semua Data Tersimpan' }
}

const isWithinRange = (rawDate: string | undefined, startDate: Date | null, endDate: Date | null) => {
  if (!startDate && !endDate) return true
  if (!rawDate) return false
  const parsed = new Date(rawDate.length === 10 ? `${rawDate}T12:00:00` : rawDate)
  if (Number.isNaN(parsed.getTime())) return false
  if (startDate && parsed < startDate) return false
  if (endDate && parsed > endDate) return false
  return true
}

const isLightHex = (hex: string) => {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return false
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.62
}

const rgbToHex = (r: number, g: number, b: number) => {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`
}

const extractPaletteFromDataUrl = (
  dataUrl: string
): Promise<{ bg: string; card: string; accent: string }> => {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 48
        canvas.height = 48
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve({ bg: '#16110e', card: '#241c17', accent: '#e6d5c1' })
          return
        }
        ctx.drawImage(img, 0, 0, 48, 48)
        const { data } = ctx.getImageData(0, 0, 48, 48)
        let rSum = 0
        let gSum = 0
        let bSum = 0
        let count = 0
        let brightest = { lum: -1, r: 230, g: 213, b: 193 }

        for (let i = 0; i < data.length; i += 4) {
          const alpha = data[i + 3]
          if (alpha < 128) continue
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]
          rSum += r
          gSum += g
          bSum += b
          count++
          const lum = 0.299 * r + 0.587 * g + 0.114 * b
          if (lum > brightest.lum) {
            brightest = { lum, r, g, b }
          }
        }

        if (count === 0) {
          resolve({ bg: '#16110e', card: '#241c17', accent: '#e6d5c1' })
          return
        }

        const avgR = rSum / count
        const avgG = gSum / count
        const avgB = bSum / count
        const bgHex = rgbToHex(avgR * 0.22, avgG * 0.19, avgB * 0.16)
        const cardHex = rgbToHex(avgR * 0.34, avgG * 0.29, avgB * 0.25)
        const accentHex =
          brightest.lum > 140
            ? rgbToHex(brightest.r, brightest.g, brightest.b)
            : rgbToHex(
                Math.min(245, avgR * 1.15 + 45),
                Math.min(238, avgG * 1.12 + 38),
                Math.min(225, avgB * 1.08 + 30)
              )

        resolve({ bg: bgHex, card: cardHex, accent: accentHex })
      } catch {
        resolve({ bg: '#16110e', card: '#241c17', accent: '#e6d5c1' })
      }
    }
    img.onerror = () => resolve({ bg: '#16110e', card: '#241c17', accent: '#e6d5c1' })
    img.src = dataUrl
  })
}

const parseVariantLabels = (variantInfo: string | null): string[] => {
  if (!variantInfo || !variantInfo.trim()) {
    return ['Regular', 'Ice', 'Hot']
  }

  const labels = variantInfo
    .split(/[\/,|]+/)
    .map((raw) => raw.trim())
    .filter(Boolean)
    .map((raw) => {
      const colonIdx = raw.lastIndexOf(':')
      return colonIdx > -1 ? raw.slice(0, colonIdx).trim() : raw
    })
    .filter(Boolean)

  return labels.length > 0 ? labels : ['Regular']
}

const downloadCsvFile = (filename: string, rows: string[][]) => {
  const csvContent = rows
    .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n')
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export default function CafePosPage() {
  const [clientNow, setClientNow] = useState<Date | undefined>(undefined)

  useEffect(() => {
    setClientNow(new Date())
  }, [])

  const [pinInput, setPinInput] = useState('')
  const [authError, setAuthError] = useState('')
  const [currentUser, setCurrentUser] = useState<StaffProfile | null>(null)
  const [isSharedOpsSession, setIsSharedOpsSession] = useState(false)
  const [staffList, setStaffList] = useState<StaffProfile[]>([])

  const [activeTab, setActiveTab] = useState<
    'pos' | 'attendance' | 'events' | 'menu' | 'purchases' | 'report' | 'members' | 'theme'
  >('pos')

  // State Absensi & Rekap Pekerja
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceRecord[]>([])
  const [attendanceStaffId, setAttendanceStaffId] = useState<string>('')
  const [attendanceNoteInput, setAttendanceNoteInput] = useState<string>('')
  const [attendanceDateFilter, setAttendanceDateFilter] = useState<string>('')
  const [attendanceSearch, setAttendanceSearch] = useState<string>('')
  const [recapStartDate, setRecapStartDate] = useState<string>('')
  const [recapEndDate, setRecapEndDate] = useState<string>('')

  const [products, setProducts] = useState<Product[]>([])
  const [selectedCategory, setSelectedCategory] = useState<string>('All')
  const [posMenuSearch, setPosMenuSearch] = useState<string>('')
  const [activeShift, setActiveShift] = useState<Shift | null>(null)
  const [allShifts, setAllShifts] = useState<Shift[]>([])
  const [openingCashInput, setOpeningCashInput] = useState('100.000')
  const [shiftLabelInput, setShiftLabelInput] = useState('Shift Reguler')
  const [isCloseShiftModalOpen, setIsCloseShiftModalOpen] = useState(false)
  const [closingCashInput, setClosingCashInput] = useState('')

  // State Branding, Custom UI & Struk
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [cafeNameInput, setCafeNameInput] = useState(DEFAULT_SETTINGS.cafe_name)
  const [logoUrlInput, setLogoUrlInput] = useState('')
  const [accentColorInput, setAccentColorInput] = useState(DEFAULT_SETTINGS.accent_color)
  const [bgColorInput, setBgColorInput] = useState(DEFAULT_SETTINGS.bg_color)
  const [cardColorInput, setCardColorInput] = useState(DEFAULT_SETTINGS.card_color)
  const [themePresetInput, setThemePresetInput] = useState(DEFAULT_SETTINGS.theme_preset)
  const [receiptWidthInput, setReceiptWidthInput] = useState<'58mm' | '80mm'>(DEFAULT_SETTINGS.receipt_width)
  const [receiptAddressInput, setReceiptAddressInput] = useState(DEFAULT_SETTINGS.receipt_address || '')
  const [receiptFooterInput, setReceiptFooterInput] = useState(DEFAULT_SETTINGS.receipt_footer)
  const [showLogoOnReceiptInput, setShowLogoOnReceiptInput] = useState(DEFAULT_SETTINGS.show_logo_on_receipt)

  // State Event Promo (Owner Only)
  const [events, setEvents] = useState<CafeEvent[]>([])
  const [activeEvent, setActiveEvent] = useState<CafeEvent | null>(null)
  const [newEventName, setNewEventName] = useState('')
  const [newEventDiscount, setNewEventDiscount] = useState('15')
  const [newEventDesc, setNewEventDesc] = useState('')

  // State Member & Promo Target Pembelian ke-N
  const [members, setMembers] = useState<MemberRecord[]>([])
  const [customerPhoneInput, setCustomerPhoneInput] = useState('')
  const [customerNameInput, setCustomerNameInput] = useState('')
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null)
  const [newMemberName, setNewMemberName] = useState('')
  const [newMemberPhone, setNewMemberPhone] = useState('')
  const [memberPromo, setMemberPromo] = useState<MemberPromoConfig>(DEFAULT_MEMBER_PROMO)

  // State Open Bill
  const [openBills, setOpenBills] = useState<OpenBillRecord[]>([])
  const [activeOpenBillId, setActiveOpenBillId] = useState<string | null>(null)
  const [billLabelInput, setBillLabelInput] = useState('')

  // State Keranjang, Transaksi & Struk
  const [cart, setCart] = useState<CartItem[]>([])
  const [discountPercentInput, setDiscountPercentInput] = useState('0')
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'qris' | 'transfer'>('cash')
  const [amountPaidInput, setAmountPaidInput] = useState('')
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null)
  const [loadingReceiptId, setLoadingReceiptId] = useState<string | null>(null)

  // State Kelola Menu & Varian
  const [newProdName, setNewProdName] = useState('')
  const [newProdCategory, setNewProdCategory] = useState('Manual Brew')
  const [newProdVariants, setNewProdVariants] = useState('Gayo / Kintamani')
  const [newProdHpp, setNewProdHpp] = useState('')
  const [newProdPrice, setNewProdPrice] = useState('')
  const [manageMenuSearch, setManageMenuSearch] = useState('')

  // State Pencatatan Pembelian
  const [purchases, setPurchases] = useState<PurchaseRow[]>([])
  const [itemName, setItemName] = useState('')
  const [purchaseCategory, setPurchaseCategory] = useState('Bahan Baku')
  const [qtyInput, setQtyInput] = useState('1')
  const [unitInput, setUnitInput] = useState('pcs')
  const [totalCostInput, setTotalCostInput] = useState('')
  const [supplierInput, setSupplierInput] = useState('')

  // State Laporan, Neraca Bulanan & Filter Periode
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [orderItemsMap, setOrderItemsMap] = useState<Record<string, ReceiptItem[]>>({})
  const [reportSearch, setReportSearch] = useState('')
  const [reportPreset, setReportPreset] = useState<ReportRangePreset>('all')
  const [customStartDate, setCustomStartDate] = useState('')
  const [customEndDate, setCustomEndDate] = useState('')

  const isOwner = currentUser?.role === 'owner'
  const isManagerOrOwner = currentUser?.role === 'owner' || currentUser?.role === 'manager'

  useEffect(() => {
    try {
      const savedBills = localStorage.getItem('pos_cafe_open_bills')
      if (savedBills) {
        const parsed = JSON.parse(savedBills)
        if (Array.isArray(parsed)) setOpenBills(parsed)
      }
      const savedMembers = localStorage.getItem('pos_cafe_members')
      if (savedMembers) {
        const parsed = JSON.parse(savedMembers)
        if (Array.isArray(parsed)) setMembers(parsed)
      }
      const savedPromo = localStorage.getItem('pos_cafe_member_promo')
      if (savedPromo) {
        setMemberPromo({ ...DEFAULT_MEMBER_PROMO, ...JSON.parse(savedPromo) })
      }
      const savedAttendance = localStorage.getItem('pos_cafe_attendance')
      if (savedAttendance) {
        const parsed = JSON.parse(savedAttendance)
        if (Array.isArray(parsed)) setAttendanceLogs(parsed)
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('pos_cafe_open_bills', JSON.stringify(openBills))
    } catch {
      // Abaikan error kuota
    }
  }, [openBills])

  useEffect(() => {
    try {
      localStorage.setItem('pos_cafe_members', JSON.stringify(members))
    } catch {
      // Abaikan error kuota
    }
  }, [members])

  useEffect(() => {
    try {
      localStorage.setItem('pos_cafe_member_promo', JSON.stringify(memberPromo))
    } catch {
      // Abaikan error kuota
    }
  }, [memberPromo])

  useEffect(() => {
    try {
      localStorage.setItem('pos_cafe_attendance', JSON.stringify(attendanceLogs))
    } catch {
      // Abaikan error kuota
    }
  }, [attendanceLogs])

  useEffect(() => {
    if (currentUser) {
      if (isSharedOpsSession) {
        setAttendanceStaffId((prev) => prev || '')
      } else {
        setAttendanceStaffId(currentUser.id)
      }

      if (currentUser.role === 'cashier' && !['pos', 'attendance', 'members'].includes(activeTab)) {
        setActiveTab('pos')
      } else if (currentUser.role === 'manager' && ['events', 'theme'].includes(activeTab)) {
        setActiveTab('pos')
      }
    }
  }, [currentUser, isSharedOpsSession, activeTab])

  const applySettingsToForm = (cfg: AppSettings) => {
    const normalized: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...cfg,
      receipt_width: cfg.receipt_width === '80mm' ? '80mm' : '58mm',
      receipt_footer: cfg.receipt_footer || DEFAULT_SETTINGS.receipt_footer,
      show_logo_on_receipt: cfg.show_logo_on_receipt ?? true,
    }
    setSettings(normalized)
    setCafeNameInput(normalized.cafe_name)
    setLogoUrlInput(normalized.logo_url || '')
    setAccentColorInput(normalized.accent_color)
    setBgColorInput(normalized.bg_color)
    setCardColorInput(normalized.card_color)
    setThemePresetInput(normalized.theme_preset)
    setReceiptWidthInput(normalized.receipt_width)
    setReceiptAddressInput(normalized.receipt_address || '')
    setReceiptFooterInput(normalized.receipt_footer)
    setShowLogoOnReceiptInput(normalized.show_logo_on_receipt)
  }

  const loadInitialData = async () => {
    const [
      prodRes,
      openShiftRes,
      allShiftsRes,
      orderRes,
      orderItemsRes,
      purchRes,
      eventRes,
      settingRes,
      memberRes,
      staffRes,
      attRes,
    ] = await Promise.all([
      supabase.from('products').select('*').order('name'),
      supabase.from('shifts').select('*').eq('status', 'open').order('clock_in', { ascending: false }).limit(1),
      supabase.from('shifts').select('*').order('clock_in', { ascending: false }).limit(300),
      supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(1000),
      supabase.from('order_items').select('id, order_id, product_name, qty, unit_price, line_total, notes').limit(3000),
      supabase.from('purchases').select('*').order('created_at', { ascending: false }).limit(1000),
      supabase.from('events').select('*').order('created_at', { ascending: false }),
      supabase.from('app_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('members').select('*').order('visit_count', { ascending: false }),
      supabase.from('staff_profiles').select('id, full_name, pin_code, role').eq('is_active', true).order('full_name'),
      supabase.from('attendance_logs').select('*').order('clock_in', { ascending: false }).limit(500),
    ])

    if (prodRes.data) setProducts(prodRes.data)
    if (openShiftRes.data && openShiftRes.data.length > 0) setActiveShift(openShiftRes.data[0])
    else setActiveShift(null)

    if (!allShiftsRes.error && allShiftsRes.data) {
      setAllShifts(allShiftsRes.data)
    }

    if (orderRes.data) setOrders(orderRes.data)

    if (orderItemsRes.data) {
      const grouped: Record<string, ReceiptItem[]> = {}
      for (const row of orderItemsRes.data as ReceiptItem[]) {
        if (!row.order_id) continue
        if (!grouped[row.order_id]) grouped[row.order_id] = []
        grouped[row.order_id].push(row)
      }
      setOrderItemsMap(grouped)
    }

    if (purchRes.data) setPurchases(purchRes.data)
    if (!memberRes.error && memberRes.data) {
      setMembers(memberRes.data)
    }
    if (!staffRes.error && staffRes.data) {
      setStaffList(staffRes.data)
    }

    let localAtt: AttendanceRecord[] = []
    try {
      const rawLocal = localStorage.getItem('pos_cafe_attendance')
      if (rawLocal) {
        const parsed = JSON.parse(rawLocal)
        if (Array.isArray(parsed)) localAtt = parsed
      }
    } catch {
      // Abaikan
    }

    if (!attRes.error && attRes.data) {
      const mappedAtt: AttendanceRecord[] = attRes.data.map((row: Record<string, unknown>) => ({
        id: String(row.id),
        staff_id: row.staff_id ? String(row.staff_id) : null,
        staff_name: String(row.staff_name || 'Staf'),
        role: String(row.role || 'cashier'),
        clock_in: String(row.clock_in || new Date().toISOString()),
        clock_out: row.clock_out ? String(row.clock_out) : null,
        note: row.note ? String(row.note) : null,
        date_key: row.date_key
          ? String(row.date_key)
          : toLocalDateKey(new Date(String(row.clock_in || Date.now()))),
      }))
      const localOnly = localAtt.filter((l) => l.id.startsWith('att-'))
      setAttendanceLogs([...localOnly, ...mappedAtt])
    } else if (localAtt.length > 0) {
      setAttendanceLogs(localAtt)
    }

    const loadedEvents: CafeEvent[] = eventRes.data || []
    setEvents(loadedEvents)

    const loadedSettings: AppSettings = settingRes.data || DEFAULT_SETTINGS
    applySettingsToForm(loadedSettings)

    if (loadedSettings.active_event_id) {
      const foundEvent = loadedEvents.find((ev) => ev.id === loadedSettings.active_event_id) || null
      setActiveEvent(foundEvent)
      if (foundEvent) {
        setDiscountPercentInput(String(foundEvent.discount_percent))
      }
    } else {
      setActiveEvent(null)
    }
  }

  useEffect(() => {
    loadInitialData()
  }, [])

  const selectableWorkers = useMemo(() => {
    const filtered = staffList.filter((s) => s.id !== DEFAULT_OPERATIONAL_USER.id)
    if (filtered.length > 0) return filtered
    return [
      { id: 'worker-muhyi', full_name: 'Muhyi', pin_code: '', role: 'cashier' as const },
      { id: 'worker-faris', full_name: 'Faris', pin_code: '', role: 'cashier' as const },
    ]
  }, [staffList])

  const targetAttendanceStaff: StaffProfile | null = useMemo(() => {
    if (!currentUser) return null
    if (isSharedOpsSession) {
      if (!attendanceStaffId) return null
      return selectableWorkers.find((s) => s.id === attendanceStaffId) || null
    }
    if (!isManagerOrOwner) return currentUser
    if (attendanceStaffId) {
      return staffList.find((s) => s.id === attendanceStaffId) || currentUser
    }
    return currentUser
  }, [currentUser, isSharedOpsSession, isManagerOrOwner, attendanceStaffId, selectableWorkers, staffList])

  const openAttendanceForSelectedStaff = useMemo(() => {
    if (!targetAttendanceStaff) return undefined
    return attendanceLogs.find(
      (rec) =>
        rec.clock_out === null &&
        (rec.staff_id === targetAttendanceStaff.id ||
          rec.staff_name.toLowerCase() === targetAttendanceStaff.full_name.toLowerCase())
    )
  }, [attendanceLogs, targetAttendanceStaff])

  const handleAttendanceClockIn = async () => {
    if (!targetAttendanceStaff) {
      setStatusMessage('Pilih nama pekerja Anda terlebih dahulu sebelum Absen Masuk.')
      return
    }
    if (openAttendanceForSelectedStaff) {
      setStatusMessage(`${targetAttendanceStaff.full_name} sudah absen masuk dan belum absen pulang.`)
      return
    }

    const now = new Date()
    const newRec: AttendanceRecord = {
      id: `att-${Date.now()}`,
      staff_id: targetAttendanceStaff.id,
      staff_name: targetAttendanceStaff.full_name,
      role: targetAttendanceStaff.role,
      clock_in: now.toISOString(),
      clock_out: null,
      note: attendanceNoteInput.trim() || (isSharedOpsSession ? 'Via Akun Operasional' : null),
      date_key: toLocalDateKey(now),
    }

    const { data, error } = await supabase
      .from('attendance_logs')
      .insert({
        staff_id: newRec.staff_id,
        staff_name: newRec.staff_name,
        role: newRec.role,
        clock_in: newRec.clock_in,
        clock_out: null,
        note: newRec.note,
        date_key: newRec.date_key,
      })
      .select()
      .single()

    const savedRec: AttendanceRecord = !error && data ? { ...newRec, id: String(data.id || newRec.id) } : newRec
    setAttendanceLogs((prev) => {
      const next = [savedRec, ...prev]
      try {
        localStorage.setItem('pos_cafe_attendance', JSON.stringify(next))
      } catch {
        // Abaikan
      }
      return next
    })
    setAttendanceNoteInput('')
    if (isSharedOpsSession) {
      setAttendanceStaffId('')
    }
    setStatusMessage(`Absen masuk tercatat atas nama ${newRec.staff_name} (${formatTimeOnly(newRec.clock_in)}).`)
  }

  const handleAttendanceClockOut = async (record?: AttendanceRecord) => {
    const target = record || openAttendanceForSelectedStaff
    if (!target || target.clock_out) return

    const nowIso = new Date().toISOString()
    const updatedNote =
      attendanceNoteInput.trim() && !target.note
        ? attendanceNoteInput.trim()
        : attendanceNoteInput.trim() && target.note
        ? `${target.note} • ${attendanceNoteInput.trim()}`
        : target.note

    setAttendanceLogs((prev) => {
      const next = prev.map((row) =>
        row.id === target.id ? { ...row, clock_out: nowIso, note: updatedNote } : row
      )
      try {
        localStorage.setItem('pos_cafe_attendance', JSON.stringify(next))
      } catch {
        // Abaikan
      }
      return next
    })

    if (!target.id.startsWith('att-')) {
      await supabase
        .from('attendance_logs')
        .update({ clock_out: nowIso, note: updatedNote })
        .eq('id', target.id)
    }

    setAttendanceNoteInput('')
    if (isSharedOpsSession) {
      setAttendanceStaffId('')
    }
    setStatusMessage(`Absen pulang tercatat atas nama ${target.staff_name} (${formatTimeOnly(nowIso)}).`)
  }

  const handleDeleteAttendance = async (record: AttendanceRecord) => {
    if (!isManagerOrOwner) return
    setAttendanceLogs((prev) => {
      const next = prev.filter((row) => row.id !== record.id)
      try {
        localStorage.setItem('pos_cafe_attendance', JSON.stringify(next))
      } catch {
        // Abaikan
      }
      return next
    })
    if (!record.id.startsWith('att-')) {
      await supabase.from('attendance_logs').delete().eq('id', record.id)
    }
    setStatusMessage(`Riwayat absen ${record.staff_name} dihapus.`)
  }

  const handleOpenReceiptFromOrder = async (order: OrderRow) => {
    setLoadingReceiptId(order.id)
    const cachedItems = orderItemsMap[order.id]
    if (cachedItems && cachedItems.length > 0) {
      setReceiptData({ order, items: cachedItems })
      setLoadingReceiptId(null)
      return
    }

    const { data: orderItems } = await supabase
      .from('order_items')
      .select('id, order_id, product_name, qty, unit_price, line_total, notes')
      .eq('order_id', order.id)

    setReceiptData({
      order,
      items: orderItems || [],
    })
    setLoadingReceiptId(null)
  }

  const handleToggleOrderItemServed = async (
    orderId: string,
    item: ReceiptItem,
    idx: number
  ) => {
    const isCurrentlyServed = item.product_name.includes('[Sudah Keluar]')
    const nextTag = isCurrentlyServed ? '[Belum Keluar]' : '[Sudah Keluar]'

    const updatedName =
      item.product_name.includes('[Sudah Keluar]') ||
      item.product_name.includes('[Belum Keluar]')
        ? item.product_name.replace(/\[(Sudah|Belum) Keluar\]/g, nextTag).trim()
        : `${item.product_name} ${nextTag}`.trim()

    setOrderItemsMap((prev) => {
      const currentList = prev[orderId] || []
      const nextList = currentList.map((row, i) => {
        const isSameItem = item.id ? row.id === item.id : i === idx
        return isSameItem ? { ...row, product_name: updatedName } : row
      })
      return { ...prev, [orderId]: nextList }
    })

    if (item.id) {
      const { error } = await supabase
        .from('order_items')
        .update({ product_name: updatedName })
        .eq('id', item.id)

      if (error) {
        setStatusMessage(`Gagal mengubah status item: ${error.message}`)
        await loadInitialData()
      }
    }
  }

  const handleMarkAllOrderItemsServed = async (orderId: string) => {
    const currentList = orderItemsMap[orderId] || []
    if (currentList.length === 0) return

    const updatedList = currentList.map((row) => {
      const nextName =
        row.product_name.includes('[Sudah Keluar]') ||
        row.product_name.includes('[Belum Keluar]')
          ? row.product_name.replace(/\[(Sudah|Belum) Keluar\]/g, '[Sudah Keluar]').trim()
          : `${row.product_name} [Sudah Keluar]`.trim()
      return { ...row, product_name: nextName }
    })

    setOrderItemsMap((prev) => ({ ...prev, [orderId]: updatedList }))

    const updates = updatedList
      .filter((row) => row.id)
      .map((row) =>
        supabase
          .from('order_items')
          .update({ product_name: row.product_name })
          .eq('id', row.id!)
      )

    if (updates.length > 0) {
      const results = await Promise.all(updates)
      const failed = results.find((r) => r.error)
      if (failed?.error) {
        setStatusMessage(`Gagal menandai semua item keluar: ${failed.error.message}`)
        await loadInitialData()
      }
    }
  }

  const handlePrintReceipt = () => {
    window.print()
  }

  const buildWhatsappReceiptUrl = (data: ReceiptData) => {
    const rawPhone = data.order.customer_phone || customerPhoneInput || ''
    const phone = normalizeWaPhone(rawPhone)
    const lines = [
      `*${settings.cafe_name}*`,
      settings.receipt_address ? `${settings.receipt_address}` : '',
      `No: ${data.order.order_number} | ${formatDateTime(data.order.created_at)}`,
      data.order.customer_name ? `Pelanggan: ${data.order.customer_name}` : '',
      `------------------------------`,
      ...data.items.map(
        (it) =>
          `${it.qty}x ${it.product_name} = ${formatRupiah(it.line_total)}${
            it.notes ? ` (${it.notes})` : ''
          }`
      ),
      `------------------------------`,
      `Total: *${formatRupiah(data.order.total_amount)}* (${data.order.payment_method.toUpperCase()})`,
      typeof data.memberVisitCount === 'number'
        ? `Progres Member: ${data.memberVisitCount}x transaksi${
            memberPromo.enabled ? ` (Target promo: ${memberPromo.targetCount}x)` : ''
          }`
        : '',
      data.rewardUnlocked
        ? `Selamat! Anda mencapai target ${memberPromo.targetCount}x transaksi & berhak diskon member!`
        : '',
      settings.receipt_footer || '',
    ].filter(Boolean)

    const encodedText = encodeURIComponent(lines.join('\n'))
    return phone ? `https://wa.me/${phone}?text=${encodedText}` : `https://wa.me/?text=${encodedText}`
  }

  const handleSelectActiveEvent = async (ev: CafeEvent | null) => {
    if (!isOwner) return
    setActiveEvent(ev)
    if (ev) {
      setDiscountPercentInput(String(ev.discount_percent))
      setStatusMessage(`Mode Event "${ev.name}" aktif! Diskon otomatis ${ev.discount_percent}% diterapkan.`)
    } else {
      setDiscountPercentInput('0')
      setStatusMessage('Mode Event dinonaktifkan. Transaksi kembali ke harga normal.')
    }

    await supabase
      .from('app_settings')
      .upsert({
        ...settings,
        id: 1,
        active_event_id: ev ? ev.id : null,
      })
  }

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isOwner || !newEventName.trim()) return

    const pct = Math.min(100, Math.max(0, Number(newEventDiscount) || 0))
    const { data, error } = await supabase
      .from('events')
      .insert({
        name: newEventName.trim(),
        discount_percent: pct,
        description: newEventDesc.trim() || null,
        is_active: true,
      })
      .select()
      .single()

    if (!error && data) {
      setNewEventName('')
      setNewEventDiscount('15')
      setNewEventDesc('')
      setEvents((prev) => [data, ...prev])
      setStatusMessage(`Event "${data.name}" (${pct}%) berhasil dibuat.`)
    }
  }

  const handleDeleteEvent = async (ev: CafeEvent) => {
    if (!isOwner) return
    if (activeEvent?.id === ev.id) {
      await handleSelectActiveEvent(null)
    }
    const { error } = await supabase.from('events').delete().eq('id', ev.id)
    if (!error) {
      setEvents((prev) => prev.filter((item) => item.id !== ev.id))
      setStatusMessage(`Event "${ev.name}" dihapus.`)
    }
  }

  const handleAddMemberManual = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanPhone = normalizeWaPhone(newMemberPhone)
    if (!cleanPhone) return

    const existing = members.find((m) => normalizeWaPhone(m.phone) === cleanPhone)
    if (existing) {
      setStatusMessage(`Nomor ${cleanPhone} sudah terdaftar (${existing.name || 'Tanpa Nama'}).`)
      return
    }

    const newRec: MemberRecord = {
      id: `mem-${Date.now()}`,
      name: newMemberName.trim() || null,
      phone: cleanPhone,
      visit_count: 0,
      total_spend: 0,
      created_at: new Date().toISOString(),
    }

    const { data, error } = await supabase
      .from('members')
      .insert({
        name: newRec.name,
        phone: newRec.phone,
        visit_count: 0,
        total_spend: 0,
      })
      .select()
      .single()

    setMembers((prev) => [!error && data ? data : newRec, ...prev])
    setNewMemberName('')
    setNewMemberPhone('')
    setStatusMessage(`Member ${newRec.name || newRec.phone} berhasil dicatat.`)
  }

  const handleLogoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result
        setLogoUrlInput(dataUrl)
        const extracted = await extractPaletteFromDataUrl(dataUrl)
        setThemePresetInput('logo-match')
        setBgColorInput(extracted.bg)
        setCardColorInput(extracted.card)
        setAccentColorInput(extracted.accent)
        setStatusMessage('Logo diunggah & palet warna disesuaikan otomatis dari warna logo.')
      }
    }
    reader.readAsDataURL(file)
  }

  const handleMatchColorsFromCurrentLogo = async () => {
    if (!logoUrlInput.trim()) return
    const extracted = await extractPaletteFromDataUrl(logoUrlInput.trim())
    setThemePresetInput('logo-match')
    setBgColorInput(extracted.bg)
    setCardColorInput(extracted.card)
    setAccentColorInput(extracted.accent)
    setStatusMessage('Warna UI diselaraskan dengan warna logo.')
  }

  const handleSaveThemeSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isOwner) return
    const payload: AppSettings = {
      id: 1,
      cafe_name: cafeNameInput.trim() || 'CAFÉ POS SYSTEM',
      logo_url: logoUrlInput.trim() || null,
      theme_preset: themePresetInput,
      accent_color: accentColorInput,
      bg_color: bgColorInput,
      card_color: cardColorInput,
      active_event_id: activeEvent ? activeEvent.id : null,
      receipt_width: receiptWidthInput,
      receipt_address: receiptAddressInput.trim() || null,
      receipt_footer: receiptFooterInput.trim() || DEFAULT_SETTINGS.receipt_footer,
      show_logo_on_receipt: showLogoOnReceiptInput,
    }

    const { error } = await supabase.from('app_settings').upsert(payload)
    if (!error) {
      setSettings(payload)
      setStatusMessage('Pengaturan tampilan UI, logo & bentuk struk berhasil disimpan!')
    } else {
      setStatusMessage(`Gagal menyimpan pengaturan: ${error.message}`)
    }
  }

  const enterSharedOperationalAccount = async () => {
    setAuthError('')
    setIsSharedOpsSession(true)
    setCurrentUser(DEFAULT_OPERATIONAL_USER)
    setAttendanceStaffId('')
    setPinInput('')
    await loadInitialData()
  }

  const handlePinLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError('')
    const cleanPin = pinInput.trim()

    if (cleanPin === DEFAULT_OPERATIONAL_USER.pin_code) {
      await enterSharedOperationalAccount()
      return
    }

    const { data, error } = await supabase
      .from('staff_profiles')
      .select('id, full_name, pin_code, role')
      .eq('pin_code', cleanPin)
      .eq('is_active', true)
      .single()

    if (error || !data) {
      setAuthError('PIN tidak ditemukan atau akun tidak aktif.')
      return
    }

    setIsSharedOpsSession(false)
    setCurrentUser(data)
    setAttendanceStaffId(data.id)
    setPinInput('')
    await loadInitialData()
  }

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentUser) return

    const { data, error } = await supabase
      .from('shifts')
      .insert({
        staff_id: currentUser.id,
        staff_name: currentUser.full_name,
        shift_label: shiftLabelInput || 'Shift',
        opening_cash: parseThousandsInput(openingCashInput),
        status: 'open',
      })
      .select()
      .single()

    if (!error && data) {
      setActiveShift(data)
      setAllShifts((prev) => [data, ...prev])
      setStatusMessage(`Shift dibuka oleh ${currentUser.full_name}.`)
    }
  }

  const handleOpenCloseShiftModal = () => {
    if (!activeShift) return
    setClosingCashInput(formatThousandsInput(activeShift.opening_cash || 0))
    setIsCloseShiftModalOpen(true)
  }

  const handleConfirmCloseShift = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeShift) return

    const closingAmount = parseThousandsInput(closingCashInput)
    const closedAt = new Date().toISOString()

    const { error } = await supabase
      .from('shifts')
      .update({
        status: 'closed',
        clock_out: closedAt,
        closing_cash: closingAmount,
      })
      .eq('id', activeShift.id)

    if (!error) {
      const closedShiftId = activeShift.id
      setAllShifts((prev) =>
        prev.map((s) =>
          s.id === closedShiftId
            ? { ...s, status: 'closed', clock_out: closedAt, closing_cash: closingAmount }
            : s
        )
      )
      setActiveShift(null)
      setIsCloseShiftModalOpen(false)
      setClosingCashInput('')
      setStatusMessage(`Shift ditutup dengan kas akhir ${formatRupiah(closingAmount)}.`)
    }
  }

  const addToCart = (product: Product) => {
    setStatusMessage('')
    const options = parseVariantLabels(product.variant_info)
    const defaultVariant = options[0] || 'Regular'
    const basePrice = Number(product.selling_price || 0)

    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          item.product.id === product.id &&
          item.selectedVariant === defaultVariant &&
          item.unitPrice === basePrice &&
          item.note.trim() === '' &&
          !item.served
      )

      if (existingIndex > -1) {
        return prev.map((item, idx) =>
          idx === existingIndex ? { ...item, qty: item.qty + 1 } : item
        )
      }

      return [
        ...prev,
        {
          lineId: `${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          product,
          selectedVariant: defaultVariant,
          unitPrice: basePrice,
          note: '',
          qty: 1,
          served: false,
        },
      ]
    })
  }

  const updateCartVariant = (lineId: string, newVariant: string) => {
    setCart((prev) =>
      prev.map((item) =>
        item.lineId === lineId ? { ...item, selectedVariant: newVariant } : item
      )
    )
  }

  const updateCartUnitPrice = (lineId: string, rawPrice: string) => {
    const parsedPrice = parseThousandsInput(rawPrice)
    setCart((prev) =>
      prev.map((item) =>
        item.lineId === lineId ? { ...item, unitPrice: parsedPrice } : item
      )
    )
  }

  const updateCartNote = (lineId: string, newNote: string) => {
    setCart((prev) =>
      prev.map((item) => (item.lineId === lineId ? { ...item, note: newNote } : item))
    )
  }

  const toggleCartServed = (lineId: string) => {
    setCart((prev) =>
      prev.map((item) =>
        item.lineId === lineId ? { ...item, served: !item.served } : item
      )
    )
  }

  const updateQty = (lineId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => (item.lineId === lineId ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    )
  }

  const handleSaveOpenBill = () => {
    if (cart.length === 0) return
    const label =
      billLabelInput.trim() ||
      customerNameInput.trim() ||
      `Bill #${openBills.length + 1}`

    const record: OpenBillRecord = {
      id: activeOpenBillId || `bill-${Date.now()}`,
      bill_label: label,
      customer_name: customerNameInput.trim(),
      customer_phone: customerPhoneInput.trim(),
      member_id: selectedMemberId,
      discount_percent: Number(discountPercentInput) || 0,
      items: cart,
      created_at: new Date().toISOString(),
    }

    setOpenBills((prev) => {
      const exists = prev.some((b) => b.id === record.id)
      if (exists) {
        return prev.map((b) => (b.id === record.id ? record : b))
      }
      return [record, ...prev]
    })

    setCart([])
    setActiveOpenBillId(null)
    setBillLabelInput('')
    setCustomerNameInput('')
    setCustomerPhoneInput('')
    setSelectedMemberId(null)
    setStatusMessage(`Open Bill "${label}" disimpan. Bisa dibuka kembali kapan saja.`)
  }

  const handleLoadOpenBill = (bill: OpenBillRecord) => {
    setCart(bill.items || [])
    setActiveOpenBillId(bill.id)
    setBillLabelInput(bill.bill_label)
    setCustomerNameInput(bill.customer_name || '')
    setCustomerPhoneInput(bill.customer_phone || '')
    setSelectedMemberId(bill.member_id || null)
    if (bill.discount_percent > 0) {
      setDiscountPercentInput(String(bill.discount_percent))
    }
    setStatusMessage(`Open Bill "${bill.bill_label}" dimuat ke keranjang.`)
  }

  const handleDeleteOpenBill = (billId: string) => {
    setOpenBills((prev) => prev.filter((b) => b.id !== billId))
    if (activeOpenBillId === billId) {
      setActiveOpenBillId(null)
    }
  }

  const handleCustomerPhoneChange = (rawVal: string) => {
    setCustomerPhoneInput(rawVal)
    const norm = normalizeWaPhone(rawVal)
    if (!norm) {
      setSelectedMemberId(null)
      return
    }
    const found = members.find((m) => normalizeWaPhone(m.phone) === norm)
    if (found) {
      setSelectedMemberId(found.id)
      if (!customerNameInput && found.name) {
        setCustomerNameInput(found.name)
      }
    } else {
      setSelectedMemberId(null)
    }
  }

  const handleDiscountPercentChange = (rawVal: string) => {
    if (rawVal === '') {
      setDiscountPercentInput('')
      return
    }
    const numeric = Math.min(100, Math.max(0, Number(rawVal) || 0))
    setDiscountPercentInput(String(numeric))
  }

  const subtotal = cart.reduce((acc, item) => acc + item.unitPrice * item.qty, 0)
  const totalHpp = cart.reduce((acc, item) => acc + item.product.hpp * item.qty, 0)
  const discountPercent = Math.min(100, Math.max(0, Number(discountPercentInput) || 0))
  const discountAmount = Math.round((subtotal * discountPercent) / 100)
  const grandTotal = Math.max(0, subtotal - discountAmount)
  const amountPaid = paymentMethod === 'cash' ? parseThousandsInput(amountPaidInput) : grandTotal
  const changeAmount = paymentMethod === 'cash' ? Math.max(0, amountPaid - grandTotal) : 0

  const handleCheckout = async () => {
    if (cart.length === 0) return
    if (paymentMethod === 'cash' && amountPaid < grandTotal) {
      setStatusMessage('Nominal uang tunai kurang dari total tagihan.')
      return
    }

    setIsSubmittingOrder(true)
    setStatusMessage('')

    const orderNumber = `ORD-${Date.now().toString().slice(-6)}`
    const normPhone = normalizeWaPhone(customerPhoneInput)
    const trimmedName = customerNameInput.trim()

    let resolvedMember: MemberRecord | null = null
    if (normPhone || trimmedName) {
      const existing =
        members.find((m) => normPhone && normalizeWaPhone(m.phone) === normPhone) ||
        members.find(
          (m) => trimmedName && (m.name || '').toLowerCase() === trimmedName.toLowerCase()
        ) ||
        null

      const nextVisits = (existing?.visit_count || 0) + 1
      const nextSpend = (existing?.total_spend || 0) + grandTotal

      if (existing) {
        resolvedMember = {
          ...existing,
          name: trimmedName || existing.name,
          phone: normPhone || existing.phone,
          visit_count: nextVisits,
          total_spend: nextSpend,
        }
        await supabase
          .from('members')
          .update({
            name: resolvedMember.name,
            visit_count: nextVisits,
            total_spend: nextSpend,
          })
          .eq('id', existing.id)

        setMembers((prev) =>
          prev.map((m) => (m.id === existing.id ? resolvedMember! : m))
        )
      } else {
        resolvedMember = {
          id: `mem-${Date.now()}`,
          name: trimmedName || null,
          phone: normPhone || trimmedName,
          visit_count: 1,
          total_spend: grandTotal,
          created_at: new Date().toISOString(),
        }
        const { data: insertedMember, error: memErr } = await supabase
          .from('members')
          .insert({
            name: resolvedMember.name,
            phone: resolvedMember.phone,
            visit_count: 1,
            total_spend: grandTotal,
          })
          .select()
          .single()

        if (!memErr && insertedMember) {
          resolvedMember = insertedMember
        }
        setMembers((prev) => [resolvedMember!, ...prev])
      }
    }

    const rewardUnlocked = Boolean(
      memberPromo.enabled &&
        resolvedMember &&
        memberPromo.targetCount > 0 &&
        resolvedMember.visit_count % memberPromo.targetCount === 0
    )

    const { data: createdOrder, error: orderError } = await supabase
      .from('orders')
      .insert({
        order_number: orderNumber,
        shift_id: activeShift?.id || null,
        cashier_name: currentUser?.full_name || 'Kasir',
        subtotal,
        discount: discountAmount,
        total_amount: grandTotal,
        total_hpp: totalHpp,
        payment_method: paymentMethod,
        amount_paid: amountPaid,
        change_amount: changeAmount,
        ...(activeEvent ? { event_name: activeEvent.name } : {}),
      })
      .select()
      .single()

    if (orderError || !createdOrder) {
      setStatusMessage(`Gagal menyimpan transaksi: ${orderError?.message || 'Error'}`)
      setIsSubmittingOrder(false)
      return
    }

    const enrichedOrder: OrderRow = {
      ...createdOrder,
      customer_name: trimmedName || resolvedMember?.name || null,
      customer_phone: normPhone || resolvedMember?.phone || null,
      member_id: resolvedMember?.id || null,
    }

    const itemsPayload = cart.map((item) => ({
      order_id: createdOrder.id,
      product_id: item.product.id,
      product_name: `${item.product.name} (${item.selectedVariant})${
        item.served ? ' [Sudah Keluar]' : ' [Belum Keluar]'
      }`,
      qty: item.qty,
      unit_price: item.unitPrice,
      unit_hpp: item.product.hpp,
      line_total: item.unitPrice * item.qty,
      ...(item.note.trim() ? { notes: item.note.trim() } : {}),
    }))

    const { data: insertedItems } = await supabase
      .from('order_items')
      .insert(itemsPayload)
      .select()

    const finalItems = insertedItems && insertedItems.length > 0 ? insertedItems : itemsPayload

    setReceiptData({
      order: enrichedOrder,
      items: finalItems,
      memberVisitCount: resolvedMember?.visit_count,
      rewardUnlocked,
    })

    if (activeOpenBillId) {
      setOpenBills((prev) => prev.filter((b) => b.id !== activeOpenBillId))
      setActiveOpenBillId(null)
      setBillLabelInput('')
    }

    setCart([])
    setCustomerNameInput('')
    setCustomerPhoneInput('')
    setSelectedMemberId(null)
    setDiscountPercentInput(activeEvent ? String(activeEvent.discount_percent) : '0')
    setAmountPaidInput('')
    setIsSubmittingOrder(false)
    setStatusMessage(
      `Transaksi ${orderNumber} tersimpan${
        rewardUnlocked
          ? ` — Member mencapai target ${memberPromo.targetCount}x transaksi (berhak diskon)!`
          : ''
      }`
    )
    await loadInitialData()
  }

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isManagerOrOwner || !newProdName.trim()) return

    const { error } = await supabase.from('products').insert({
      name: newProdName.trim(),
      category: newProdCategory.trim() || 'Coffee',
      variant_info: newProdVariants.trim() || 'Regular',
      hpp: parseThousandsInput(newProdHpp),
      selling_price: parseThousandsInput(newProdPrice),
      is_available: true,
    })

    if (!error) {
      setNewProdName('')
      setNewProdVariants('Gayo / Kintamani')
      setNewProdHpp('')
      setNewProdPrice('')
      setStatusMessage('Menu baru berhasil ditambahkan.')
      await loadInitialData()
    }
  }

  const handleUpdateName = async (product: Product, rawName: string) => {
    if (!isManagerOrOwner) return
    const nextName = rawName.trim()
    if (!nextName || nextName === product.name) return

    const { error } = await supabase
      .from('products')
      .update({ name: nextName })
      .eq('id', product.id)

    if (!error) {
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, name: nextName } : p))
      )
      setStatusMessage(`Nama menu diperbarui menjadi "${nextName}".`)
    }
  }

  const handleUpdateVariantInfo = async (product: Product, nextVariants: string) => {
    if (!isManagerOrOwner) return
    const { error } = await supabase
      .from('products')
      .update({ variant_info: nextVariants.trim() || null })
      .eq('id', product.id)

    if (!error) {
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, variant_info: nextVariants } : p))
      )
      setStatusMessage(`Varian untuk "${product.name}" diperbarui.`)
    }
  }

  const handleUpdateSellingPrice = async (product: Product, rawPrice: string) => {
    if (!isManagerOrOwner) return
    const nextPrice = parseThousandsInput(rawPrice)
    if (nextPrice === Number(product.selling_price || 0)) return

    const { error } = await supabase
      .from('products')
      .update({ selling_price: nextPrice })
      .eq('id', product.id)

    if (!error) {
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, selling_price: nextPrice } : p))
      )
      setStatusMessage(`Harga dasar "${product.name}" diperbarui menjadi ${formatRupiah(nextPrice)}.`)
    }
  }

  const handleUpdateHpp = async (product: Product, rawHpp: string) => {
    if (!isManagerOrOwner) return
    const nextHpp = parseThousandsInput(rawHpp)
    if (nextHpp === Number(product.hpp || 0)) return

    const { error } = await supabase
      .from('products')
      .update({ hpp: nextHpp })
      .eq('id', product.id)

    if (!error) {
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, hpp: nextHpp } : p))
      )
      setStatusMessage(`HPP untuk "${product.name}" diperbarui menjadi ${formatRupiah(nextHpp)}.`)
    }
  }

  const handleToggleProductAvailable = async (product: Product) => {
    if (!isManagerOrOwner) return
    const nextState = !product.is_available
    const { error } = await supabase
      .from('products')
      .update({ is_available: nextState })
      .eq('id', product.id)

    if (!error) {
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, is_available: nextState } : p))
      )
    }
  }

  const handleAddPurchase = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isManagerOrOwner || !itemName.trim()) return

    const parsedCost = parseThousandsInput(totalCostInput)
    const { error } = await supabase.from('purchases').insert({
      item_name: itemName.trim(),
      category: purchaseCategory,
      quantity: Number(qtyInput) || 1,
      unit: unitInput || 'pcs',
      total_cost: parsedCost,
      supplier_or_store: supplierInput.trim() || null,
      recorded_by: currentUser?.full_name || 'Staf',
    })

    if (!error) {
      setItemName('')
      setQtyInput('1')
      setTotalCostInput('')
      setSupplierInput('')
      setStatusMessage(`Data pembelian (${formatRupiah(parsedCost)}) berhasil dicatat.`)
      await loadInitialData()
    }
  }

  const activeAccent = activeTab === 'theme' ? accentColorInput : settings.accent_color
  const activeBg = activeTab === 'theme' ? bgColorInput : settings.bg_color
  const activeCard = activeTab === 'theme' ? cardColorInput : settings.card_color
  const activeCafeName = activeTab === 'theme' ? cafeNameInput : settings.cafe_name
  const activeLogo = activeTab === 'theme' ? logoUrlInput : settings.logo_url
  const accentTextColor = isLightHex(activeAccent) ? '#16110e' : '#f5ede3'

  const effectiveReceiptWidth = activeTab === 'theme' ? receiptWidthInput : settings.receipt_width
  const effectiveReceiptAddress = activeTab === 'theme' ? receiptAddressInput : settings.receipt_address
  const effectiveReceiptFooter = activeTab === 'theme' ? receiptFooterInput : settings.receipt_footer
  const effectiveShowLogoOnReceipt = activeTab === 'theme' ? showLogoOnReceiptInput : settings.show_logo_on_receipt

  const { startDate: reportStart, endDate: reportEnd, label: reportRangeLabel } =
    getReportDateRange(reportPreset, customStartDate, customEndDate, clientNow)

  const filteredOrders = useMemo(() => {
    const q = reportSearch.trim().toLowerCase()
    return orders.filter((o) => {
      if (!isWithinRange(o.created_at, reportStart, reportEnd)) return false
      if (!q) return true
      const itemsText = (orderItemsMap[o.id] || [])
        .map((it) => `${it.product_name} ${it.notes || ''}`)
        .join(' ')
        .toLowerCase()
      return (
        o.order_number.toLowerCase().includes(q) ||
        (o.cashier_name || '').toLowerCase().includes(q) ||
        (o.customer_name || '').toLowerCase().includes(q) ||
        itemsText.includes(q)
      )
    })
  }, [orders, reportStart, reportEnd, reportSearch, orderItemsMap])

  const filteredPurchases = purchases.filter((p) =>
    isWithinRange(p.created_at || p.purchase_date, reportStart, reportEnd)
  )

  const filteredShifts = useMemo(
    () => allShifts.filter((s) => isWithinRange(s.clock_in, reportStart, reportEnd)),
    [allShifts, reportStart, reportEnd]
  )

  const monthlyBalanceRows = useMemo<MonthlyBalanceRow[]>(() => {
    const map: Record<string, MonthlyBalanceRow> = {}

    const ensureBucket = (rawDate: string | undefined) => {
      if (!rawDate) return null
      const parsed = new Date(rawDate.length === 10 ? `${rawDate}T12:00:00` : rawDate)
      if (Number.isNaN(parsed.getTime())) return null
      const monthKey = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`
      if (!map[monthKey]) {
        map[monthKey] = {
          monthKey,
          monthLabel: parsed.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
          orderCount: 0,
          grossSales: 0,
          totalHpp: 0,
          grossProfit: 0,
          totalPurchases: 0,
          netCashFlow: 0,
        }
      }
      return map[monthKey]
    }

    for (const o of orders) {
      const bucket = ensureBucket(o.created_at)
      if (!bucket) continue
      const salesVal = Number(o.total_amount || 0)
      const hppVal = Number(o.total_hpp || 0)
      bucket.orderCount += 1
      bucket.grossSales += salesVal
      bucket.totalHpp += hppVal
    }

    for (const p of purchases) {
      const bucket = ensureBucket(p.purchase_date || p.created_at)
      if (!bucket) continue
      bucket.totalPurchases += Number(p.total_cost || 0)
    }

    return Object.values(map)
      .map((row) => ({
        ...row,
        grossProfit: row.grossSales - row.totalHpp,
        netCashFlow: row.grossSales - row.totalPurchases,
      }))
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
  }, [orders, purchases])

  const totalSales = filteredOrders.reduce((acc, o) => acc + Number(o.total_amount || 0), 0)
  const totalOrdersHpp = filteredOrders.reduce((acc, o) => acc + Number(o.total_hpp || 0), 0)
  const totalPurchases = filteredPurchases.reduce((acc, p) => acc + Number(p.total_cost || 0), 0)
  const netSalesAfterPurchases = totalSales - totalPurchases
  const grossProfitFromHpp = totalSales - totalOrdersHpp

  const todayKey = clientNow ? toLocalDateKey(clientNow) : ''
  const activeDutyLogs = useMemo(
    () => attendanceLogs.filter((rec) => rec.clock_out === null),
    [attendanceLogs]
  )

  const visibleAttendanceLogs = useMemo(() => {
    if (isSharedOpsSession || isManagerOrOwner || !currentUser) return attendanceLogs
    return attendanceLogs.filter(
      (rec) =>
        rec.staff_id === currentUser.id ||
        rec.staff_name.toLowerCase() === currentUser.full_name.toLowerCase()
    )
  }, [attendanceLogs, isSharedOpsSession, isManagerOrOwner, currentUser])

  const filteredAttendanceLogs = useMemo(() => {
    const q = attendanceSearch.trim().toLowerCase()
    return visibleAttendanceLogs.filter((rec) => {
      if (attendanceDateFilter && rec.date_key !== attendanceDateFilter) return false
      if (!q) return true
      return (
        rec.staff_name.toLowerCase().includes(q) ||
        rec.role.toLowerCase().includes(q) ||
        (rec.note || '').toLowerCase().includes(q)
      )
    })
  }, [visibleAttendanceLogs, attendanceDateFilter, attendanceSearch])

  const attendanceRecapSummary = useMemo(() => {
    const map: Record<
      string,
      {
        staffName: string
        role: string
        totalSessions: number
        uniqueDays: Set<string>
        totalMinutes: number
        isCurrentlyActive: boolean
      }
    > = {}

    for (const rec of attendanceLogs) {
      if (recapStartDate && rec.date_key < recapStartDate) continue
      if (recapEndDate && rec.date_key > recapEndDate) continue

      const key = rec.staff_name.toLowerCase()
      if (!map[key]) {
        map[key] = {
          staffName: rec.staff_name,
          role: rec.role,
          totalSessions: 0,
          uniqueDays: new Set<string>(),
          totalMinutes: 0,
          isCurrentlyActive: false,
        }
      }
      map[key].totalSessions += 1
      map[key].uniqueDays.add(rec.date_key)
      map[key].totalMinutes += getDurationMinutes(rec.clock_in, rec.clock_out)
      if (rec.clock_out === null) {
        map[key].isCurrentlyActive = true
      }
    }

    return Object.values(map)
      .map((item) => ({
        staffName: item.staffName,
        role: item.role,
        totalSessions: item.totalSessions,
        totalDays: item.uniqueDays.size,
        totalMinutes: item.totalMinutes,
        isCurrentlyActive: item.isCurrentlyActive,
      }))
      .sort((a, b) => b.totalMinutes - a.totalMinutes)
  }, [attendanceLogs, recapStartDate, recapEndDate])

  const handleCopyAttendanceRecap = async () => {
    const periodText =
      recapStartDate || recapEndDate
        ? `${recapStartDate || 'Awal'} s/d ${recapEndDate || 'Sekarang'}`
        : 'Semua Periode'
    const lines = [
      `*REKAP ABSENSI PEKERJA - ${settings.cafe_name}*`,
      `Periode: ${periodText}`,
      `------------------------------`,
      ...attendanceRecapSummary.map(
        (r, i) =>
          `${i + 1}. ${r.staffName} (${r.role.toUpperCase()}): ${r.totalDays} hari (${r.totalSessions} shift) • Total ${formatMinutesLabel(r.totalMinutes)}`
      ),
    ]
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setStatusMessage('Rekap absensi berhasil disalin ke clipboard (siap paste ke WhatsApp).')
    } catch {
      setStatusMessage('Gagal menyalin otomatis. Silakan gunakan tombol Export CSV.')
    }
  }

  const handleExportAttendanceRecapCsv = () => {
    const rows = [
      ['Nama Pekerja', 'Role', 'Jumlah Hari Hadir', 'Total Sesi Shift', 'Total Durasi Kerja', 'Status Saat Ini'],
      ...attendanceRecapSummary.map((r) => [
        r.staffName,
        r.role.toUpperCase(),
        String(r.totalDays),
        String(r.totalSessions),
        formatMinutesLabel(r.totalMinutes),
        r.isCurrentlyActive ? 'Sedang Bertugas' : 'Selesai',
      ]),
    ]
    downloadCsvFile(`rekap-absensi-${toLocalDateKey(new Date())}.csv`, rows)
  }

  const handleExportMonthlyBalanceCsv = () => {
    const rows = [
      [
        'Bulan',
        'Jumlah Transaksi',
        'Omzet Penjualan (Rp)',
        'Total Belanja/Pengeluaran (Rp)',
        'Arus Kas Bersih (Rp)',
        'Estimasi HPP (Rp)',
        'Laba Kotor HPP (Rp)',
      ],
      ...monthlyBalanceRows.map((m) => [
        m.monthLabel,
        String(m.orderCount),
        String(m.grossSales),
        String(m.totalPurchases),
        String(m.netCashFlow),
        String(m.totalHpp),
        String(m.grossProfit),
      ]),
    ]
    downloadCsvFile(`neraca-bulanan-${toLocalDateKey(new Date())}.csv`, rows)
  }

  const availableNavTabs = useMemo(() => {
    const baseTabs: { id: typeof activeTab; label: string }[] = [
      { id: 'pos', label: 'Kasir (POS)' },
      {
        id: 'attendance',
        label: isManagerOrOwner ? `Absensi & Rekap (${activeDutyLogs.length} aktif)` : 'Absensi Pekerja',
      },
      { id: 'members', label: `Member (${members.length})` },
    ]

    if (isManagerOrOwner) {
      baseTabs.push(
        { id: 'menu', label: 'Menu & Varian' },
        { id: 'purchases', label: 'Pembelian' },
        { id: 'report', label: 'Laporan, Neraca & Shift' }
      )
    }

    if (isOwner) {
      baseTabs.push(
        {
          id: 'events',
          label: activeEvent ? `Event: ${activeEvent.name} (${activeEvent.discount_percent}%)` : 'Event (Owner)',
        },
        { id: 'theme', label: 'Tampilan & Struk (Owner)' }
      )
    }

    return baseTabs
  }, [isManagerOrOwner, isOwner, activeDutyLogs.length, members.length, activeEvent])

  const closeShiftModalNode = isCloseShiftModalOpen && activeShift ? (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 print:hidden">
      <form
        onSubmit={handleConfirmCloseShift}
        style={{ backgroundColor: activeCard }}
        className="w-full max-w-sm border border-[#3d3028] rounded-2xl p-6 space-y-4 shadow-2xl"
      >
        <div>
          <h3 className="font-bold text-lg">Tutup Shift ({activeShift.staff_name})</h3>
          <p className="text-xs text-[#b8a694] mt-1">
            Modal kas awal: <span className="text-[#f5ede3] font-semibold">{formatRupiah(activeShift.opening_cash)}</span>
          </p>
        </div>

        <div>
          <label className="block text-xs text-[#b8a694] mb-1">
            Total Uang Kas Aktual di Laci (Rp)
          </label>
          <input
            type="text"
            inputMode="numeric"
            required
            value={closingCashInput}
            onChange={(e) => setClosingCashInput(formatThousandsInput(e.target.value))}
            placeholder="0"
            className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-[#4a3a30] text-right font-mono text-base font-bold focus:outline-none"
          />
        </div>

        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={() => setIsCloseShiftModalOpen(false)}
            className="flex-1 py-2.5 rounded-xl bg-[#332720] hover:bg-[#42332a] text-xs font-semibold cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            style={{ backgroundColor: activeAccent, color: accentTextColor }}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
          >
            Simpan & Tutup Shift
          </button>
        </div>
      </form>
    </div>
  ) : null

  const receiptModalNode = receiptData ? (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 print:static print:bg-white print:p-0">
      <div
        className={`receipt-print-area w-full ${
          effectiveReceiptWidth === '80mm' ? 'max-w-md' : 'max-w-xs'
        } bg-[#fbf6f0] text-[#1c1511] font-mono rounded-2xl p-5 shadow-2xl border border-[#d9c8b4] print:max-w-none print:rounded-none print:border-0 print:shadow-none print:p-2`}
      >
        <div className="text-center border-b border-dashed border-[#8c7864] pb-3">
          {effectiveShowLogoOnReceipt && settings.logo_url && (
            <img
              src={settings.logo_url}
              alt={settings.cafe_name}
              className="h-10 w-auto object-contain mx-auto mb-1.5"
            />
          )}
          <h2 className="font-bold text-sm tracking-wide uppercase">{settings.cafe_name}</h2>
          {effectiveReceiptAddress && (
            <p className="text-[11px] text-[#5e4e40] mt-0.5 leading-snug">{effectiveReceiptAddress}</p>
          )}
          <p className="text-[11px] text-[#736151] mt-0.5">
            {formatDateTime(receiptData.order.created_at)}
          </p>
        </div>

        <div className="py-2.5 border-b border-dashed border-[#8c7864] text-[11px] space-y-1">
          <div className="flex justify-between">
            <span className="text-[#6e5d4e]">No. Order</span>
            <span className="font-semibold">{receiptData.order.order_number}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#6e5d4e]">Kasir</span>
            <span>{receiptData.order.cashier_name || '-'}</span>
          </div>
          {receiptData.order.customer_name && (
            <div className="flex justify-between">
              <span className="text-[#6e5d4e]">Pelanggan</span>
              <span className="font-semibold">{receiptData.order.customer_name}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-[#6e5d4e]">Bayar</span>
            <span className="uppercase font-medium">{receiptData.order.payment_method}</span>
          </div>
          {receiptData.order.event_name && (
            <div className="flex justify-between">
              <span className="text-[#6e5d4e]">Event</span>
              <span className="font-semibold">{receiptData.order.event_name}</span>
            </div>
          )}
        </div>

        <div className="py-2.5 border-b border-dashed border-[#8c7864] space-y-2 text-[11px]">
          {receiptData.items.map((item, idx) => (
            <div key={item.id || idx} className="space-y-0.5">
              <div className="flex justify-between font-semibold gap-2">
                <span>
                  {item.qty}x {item.product_name}
                </span>
                <span className="shrink-0">{formatRupiah(item.line_total)}</span>
              </div>
              <div className="flex justify-between text-[10px] text-[#6e5d4e] gap-2">
                <span>@{formatRupiah(item.unit_price)}</span>
                {item.notes && <span className="italic text-right">Catatan: {item.notes}</span>}
              </div>
            </div>
          ))}
        </div>

        <div className="py-2.5 border-b border-dashed border-[#8c7864] text-[11px] space-y-1">
          <div className="flex justify-between text-[#5e4e40]">
            <span>Subtotal</span>
            <span>{formatRupiah(receiptData.order.subtotal ?? receiptData.order.total_amount)}</span>
          </div>
          {(receiptData.order.discount ?? 0) > 0 && (
            <div className="flex justify-between text-[#5e4e40]">
              <span>Diskon</span>
              <span>-{formatRupiah(receiptData.order.discount ?? 0)}</span>
            </div>
          )}
          <div className="flex justify-between text-xs font-bold pt-1">
            <span>TOTAL</span>
            <span>{formatRupiah(receiptData.order.total_amount)}</span>
          </div>
          {receiptData.order.payment_method === 'cash' && (
            <>
              <div className="flex justify-between text-[#5e4e40]">
                <span>Tunai</span>
                <span>{formatRupiah(receiptData.order.amount_paid ?? receiptData.order.total_amount)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Kembalian</span>
                <span>{formatRupiah(receiptData.order.change_amount ?? 0)}</span>
              </div>
            </>
          )}
          {typeof receiptData.memberVisitCount === 'number' && (
            <div className="pt-1 text-[10px] text-emerald-800 font-semibold">
              Progres Member: {receiptData.memberVisitCount}x transaksi
              {receiptData.rewardUnlocked
                ? ` — Target ${memberPromo.targetCount}x tercapai (Diskon Member Aktif!)`
                : ''}
            </div>
          )}
        </div>

        <p className="text-center text-[11px] text-[#5e4e40] pt-3 leading-snug whitespace-pre-line">
          {effectiveReceiptFooter}
        </p>

        <div className="mt-4 flex flex-wrap gap-2 font-sans print:hidden">
          <a
            href={buildWhatsappReceiptUrl(receiptData)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold text-center cursor-pointer"
          >
            Kirim WA
          </a>
          <button
            type="button"
            onClick={handlePrintReceipt}
            className="flex-1 py-2.5 px-3 rounded-xl bg-[#241c17] hover:bg-[#382b23] text-[#f5ede3] text-xs font-bold cursor-pointer"
          >
            Cetak ({effectiveReceiptWidth})
          </button>
          <button
            type="button"
            onClick={() => setReceiptData(null)}
            className="px-3.5 py-2.5 rounded-xl bg-[#e6d5c1] hover:bg-[#d8c2a8] text-[#1c1511] text-xs font-semibold cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>

      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .receipt-print-area,
          .receipt-print-area * {
            visibility: visible;
          }
          .receipt-print-area {
            position: fixed;
            left: 0;
            top: 0;
            width: ${effectiveReceiptWidth};
            margin: 0 auto;
          }
        }
      `}</style>
    </div>
  ) : null

  if (!currentUser) {
    return (
      <main
        style={{ backgroundColor: settings.bg_color }}
        className="min-h-screen text-[#f5ede3] flex items-center justify-center p-6"
      >
        <div
          style={{ backgroundColor: settings.card_color }}
          className="w-full max-w-md border border-[#3d3028] rounded-2xl p-8 shadow-xl"
        >
          {settings.logo_url && (
            <img
              src={settings.logo_url}
              alt={settings.cafe_name}
              className="h-14 w-auto object-contain mb-4 rounded-lg"
            />
          )}
          <p
            style={{ color: settings.accent_color }}
            className="text-xs uppercase tracking-widest font-semibold"
          >
            {settings.cafe_name}
          </p>
          <h1 className="text-2xl font-bold mt-1">Masuk Operasional / PIN Staf</h1>
          <p className="text-sm text-[#b8a694] mt-1">
            Gunakan akun operasional harian bersama atau masuk dengan PIN Manager/Owner.
          </p>

          <button
            type="button"
            onClick={enterSharedOperationalAccount}
            style={{
              backgroundColor: settings.accent_color,
              color: isLightHex(settings.accent_color) ? '#16110e' : '#f5ede3',
            }}
            className="mt-5 w-full py-3 rounded-xl font-bold text-sm transition hover:opacity-90 cursor-pointer"
          >
            Masuk Akun Operasional (Default)
          </button>

          <form onSubmit={handlePinLogin} className="mt-5 pt-5 border-t border-[#3d3028] space-y-3">
            <label className="block text-xs text-[#b8a694]">Atau Masuk Pakai PIN</label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Masukkan PIN"
              className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-[#4a3a30] text-center text-lg tracking-[0.35em] focus:outline-none"
            />
            {authError && <p className="text-sm text-rose-400">{authError}</p>}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl font-semibold text-sm bg-[#332720] hover:bg-[#42332a] text-[#f5ede3] border border-[#4a3a30] transition cursor-pointer"
            >
              Masuk dengan PIN
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[#3d3028] text-xs text-[#b8a694] space-y-1">
            <p>PIN Awal Uji Coba:</p>
            <p>• Operasional Harian (Default): <span className="text-[#f5ede3] font-mono">0000</span></p>
            <p>• Owner: <span className="text-[#f5ede3] font-mono">1111</span></p>
            <p>• Manajer Shift: <span className="text-[#f5ede3] font-mono">2222</span></p>
          </div>
        </div>
      </main>
    )
  }

  const availableProducts = products.filter((p) => p.is_available)
  const categories = ['All', ...Array.from(new Set(availableProducts.map((p) => p.category)))]
  const posQuery = posMenuSearch.trim().toLowerCase()
  const filteredProducts = availableProducts.filter((p) => {
    const matchCategory = selectedCategory === 'All' || p.category === selectedCategory
    if (!matchCategory) return false
    if (!posQuery) return true
    return (
      p.name.toLowerCase().includes(posQuery) ||
      p.category.toLowerCase().includes(posQuery) ||
      (p.variant_info || '').toLowerCase().includes(posQuery)
    )
  })

  const manageQuery = manageMenuSearch.trim().toLowerCase()
  const filteredManageProducts = manageQuery
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(manageQuery) ||
          p.category.toLowerCase().includes(manageQuery) ||
          (p.variant_info || '').toLowerCase().includes(manageQuery)
      )
    : products

  return (
    <div
      style={{ backgroundColor: activeBg }}
      className="min-h-screen text-[#f5ede3] flex flex-col transition-colors print:bg-white"
    >
      {receiptModalNode}
      {closeShiftModalNode}

      {/* Top Bar */}
      <header
        style={{ backgroundColor: activeCard }}
        className="border-b border-[#3d3028] px-6 py-4 flex flex-wrap items-center justify-between gap-4 print:hidden"
      >
        <div className="flex items-center gap-3">
          {activeLogo && (
            <img
              src={activeLogo}
              alt={activeCafeName}
              className="h-10 w-10 object-contain rounded-lg bg-black/30 p-1 border border-[#3d3028]"
            />
          )}
          <div>
            <span
              style={{ color: activeAccent }}
              className="text-xs uppercase tracking-wider font-semibold"
            >
              {activeCafeName} • {isSharedOpsSession ? 'OPERASIONAL HARIAN' : currentUser.role.toUpperCase()} ({currentUser.full_name})
            </span>
            <h1 className="text-lg font-bold">POS Kasir & Operasional</h1>
          </div>
        </div>

        <nav className="flex items-center gap-2 flex-wrap">
          {availableNavTabs.map((tab) => {
            const isSelected = activeTab === tab.id
            const isEventHighlight = tab.id === 'events' && activeEvent !== null
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={
                  isSelected
                    ? { backgroundColor: activeAccent, color: accentTextColor }
                    : isEventHighlight
                    ? { borderColor: activeAccent, color: activeAccent }
                    : undefined
                }
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium cursor-pointer transition ${
                  isSelected
                    ? 'font-semibold'
                    : isEventHighlight
                    ? 'bg-black/40 border'
                    : 'bg-black/30 text-[#d8c7b6] hover:bg-black/50 border border-[#3d3028]'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </nav>

        <div className="flex items-center gap-3">
          {activeShift ? (
            <button
              onClick={handleOpenCloseShiftModal}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-950 text-emerald-300 border border-emerald-700 hover:bg-emerald-900 cursor-pointer"
            >
              Shift Aktif ({activeShift.staff_name}) • Tutup
            </button>
          ) : (
            <span className="px-3 py-2 rounded-lg text-xs font-semibold bg-black/40 text-[#c9b8a6] border border-[#4a3a30]">
              Belum Shift
            </span>
          )}
          <button
            onClick={() => {
              setCurrentUser(null)
              setIsSharedOpsSession(false)
            }}
            className="px-3 py-2 rounded-lg text-xs bg-black/40 hover:bg-black/60 text-[#d8c7b6] border border-[#3d3028] cursor-pointer"
          >
            Keluar
          </button>
        </div>
      </header>

      {/* Banner Event Aktif */}
      {activeEvent && (
        <div
          style={{ borderColor: activeAccent }}
          className="bg-black/50 border-b px-6 py-2.5 text-xs sm:text-sm flex flex-wrap justify-between items-center gap-2 print:hidden"
        >
          <div className="flex items-center gap-2">
            <span
              style={{ backgroundColor: activeAccent, color: accentTextColor }}
              className="px-2 py-0.5 rounded text-[11px] font-bold uppercase"
            >
              Event Berjalan
            </span>
            <span className="font-semibold">{activeEvent.name}</span>
            <span className="text-[#b8a694]">
              — Diskon otomatis <strong style={{ color: activeAccent }}>{activeEvent.discount_percent}%</strong> berlaku untuk semua transaksi
            </span>
          </div>
          {isOwner && (
            <button
              type="button"
              onClick={() => handleSelectActiveEvent(null)}
              className="text-xs underline text-[#d8c7b6] hover:text-white cursor-pointer"
            >
              Matikan Event
            </button>
          )}
        </div>
      )}

      {statusMessage && (
        <div className="bg-white/5 border-b border-[#3d3028] px-6 py-2 text-xs sm:text-sm text-[#f5ede3] flex justify-between items-center gap-3 print:hidden">
          <span>{statusMessage}</span>
          <div className="flex items-center gap-3">
            {receiptData && (
              <button
                type="button"
                onClick={() => setReceiptData(receiptData)}
                className="text-xs underline font-semibold cursor-pointer"
              >
                Buka Struk
              </button>
            )}
            <button onClick={() => setStatusMessage('')} className="text-xs underline cursor-pointer">
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Form Buka Shift Jika Belum Ada Shift Aktif */}
      {!activeShift && activeTab === 'pos' && (
        <div
          style={{ backgroundColor: activeCard }}
          className="mx-6 mt-6 border border-[#3d3028] rounded-2xl p-5 print:hidden"
        >
          <h2 style={{ color: activeAccent }} className="font-semibold">
            Buka Shift & Modal Kas Awal
          </h2>
          <form onSubmit={handleOpenShift} className="mt-3 flex flex-wrap gap-3 items-end">
            <div>
              <label className="block text-xs text-[#b8a694] mb-1">Nama Shift</label>
              <input
                type="text"
                value={shiftLabelInput}
                onChange={(e) => setShiftLabelInput(e.target.value)}
                className="px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#b8a694] mb-1">Modal Kas Awal (Rp)</label>
              <input
                type="text"
                inputMode="numeric"
                value={openingCashInput}
                onChange={(e) => setOpeningCashInput(formatThousandsInput(e.target.value))}
                placeholder="100.000"
                className="px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm font-mono text-right"
              />
            </div>
            <button
              type="submit"
              style={{ backgroundColor: activeAccent, color: accentTextColor }}
              className="px-4 py-2 rounded-lg font-semibold text-sm cursor-pointer"
            >
              Mulai Shift Sekarang
            </button>
          </form>
        </div>
      )}

      {/* TAB 1: KASIR (POS) */}
      {activeTab === 'pos' && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 p-6 items-start print:hidden">
          <div className="lg:col-span-2 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    style={
                      selectedCategory === cat
                        ? { backgroundColor: activeAccent, color: accentTextColor }
                        : { backgroundColor: activeCard }
                    }
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
                      selectedCategory === cat
                        ? 'font-semibold'
                        : 'text-[#d8c7b6] border border-[#3d3028] hover:border-[#59463b]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64 shrink-0">
                <input
                  type="text"
                  value={posMenuSearch}
                  onChange={(e) => setPosMenuSearch(e.target.value)}
                  placeholder="Cari nama menu atau varian..."
                  className="w-full pl-3.5 pr-8 py-2 rounded-xl bg-black/40 border border-[#4a3a30] text-xs text-[#f5ede3] placeholder:text-[#8c7864] focus:outline-none"
                />
                {posMenuSearch && (
                  <button
                    type="button"
                    onClick={() => setPosMenuSearch('')}
                    aria-label="Hapus pencarian menu"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#b8a694] hover:text-white text-sm font-bold cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div
                style={{ backgroundColor: activeCard }}
                className="border border-[#3d3028] rounded-2xl p-8 text-center space-y-2"
              >
                <p className="text-sm text-[#b8a694]">
                  Menu <span className="text-[#f5ede3] font-semibold">&quot;{posMenuSearch}&quot;</span> tidak ditemukan
                  {selectedCategory !== 'All' ? ` di kategori ${selectedCategory}` : ''}.
                </p>
                {(posMenuSearch || selectedCategory !== 'All') && (
                  <button
                    type="button"
                    onClick={() => {
                      setPosMenuSearch('')
                      setSelectedCategory('All')
                    }}
                    className="text-xs underline text-[#d8c7b6] hover:text-white cursor-pointer"
                  >
                    Tampilkan semua menu
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {filteredProducts.map((product) => {
                  const variantList = parseVariantLabels(product.variant_info)
                  return (
                    <button
                      key={product.id}
                      onClick={() => addToCart(product)}
                      style={{ backgroundColor: activeCard }}
                      className="text-left hover:opacity-90 border border-[#3d3028] rounded-2xl p-4 transition flex flex-col justify-between cursor-pointer"
                    >
                      <div>
                        <span className="text-[11px] uppercase tracking-wider text-[#b8a694]">
                          {product.category}
                        </span>
                        <h3 className="font-semibold text-base mt-1">{product.name}</h3>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {variantList.map((v) => (
                            <span
                              key={v}
                              className="text-[11px] px-2 py-0.5 rounded bg-black/40 text-[#d8c7b6] border border-[#3d3028]"
                            >
                              {v}
                            </span>
                          ))}
                        </div>
                      </div>
                      <p style={{ color: activeAccent }} className="font-bold mt-4">
                        {formatRupiah(product.selling_price)}
                      </p>
                    </button>
                  )
                })}
              </div>
            )}

            {/* Daftar Open Bill Aktif */}
            <div
              style={{ backgroundColor: activeCard }}
              className="border border-[#3d3028] rounded-2xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm">Open Bill Tersimpan ({openBills.length})</h3>
                {activeOpenBillId && (
                  <span className="text-xs text-emerald-400 font-semibold">
                    Sedang mengedit bill aktif
                  </span>
                )}
              </div>
              {openBills.length === 0 ? (
                <p className="text-xs text-[#9c8977]">
                  Belum ada open bill. Klik &quot;Simpan Open Bill&quot; di panel kanan jika pelanggan pesan dulu lalu bayar belakangan.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {openBills.map((bill) => {
                    const billTotal = bill.items.reduce((s, i) => s + i.unitPrice * i.qty, 0)
                    const servedCount = bill.items.filter((i) => i.served).length
                    return (
                      <div
                        key={bill.id}
                        className="bg-black/40 border border-[#3d3028] rounded-xl p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{bill.bill_label}</p>
                          <p className="text-[11px] text-[#b8a694] truncate">
                            {bill.items.reduce((s, i) => s + i.qty, 0)} item • Keluar: {servedCount}/{bill.items.length} • {formatRupiah(billTotal)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleLoadOpenBill(bill)}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#332720] hover:bg-[#42332a] cursor-pointer"
                          >
                            Buka
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteOpenBill(bill.id)}
                            className="px-2 py-1 rounded-lg text-[11px] text-rose-400 hover:bg-rose-950/50 cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Panel Pesanan & Pembayaran */}
          <div
            style={{ backgroundColor: activeCard }}
            className="border border-[#3d3028] rounded-2xl p-5 flex flex-col justify-between lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)]"
          >
            <div className="flex flex-col min-h-0 flex-1">
              <h2 className="font-bold text-lg border-b border-[#3d3028] pb-3 shrink-0">
                Pesanan Aktif ({cart.reduce((s, i) => s + i.qty, 0)} item)
              </h2>

              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 shrink-0">
                <input
                  type="text"
                  value={customerPhoneInput}
                  onChange={(e) => handleCustomerPhoneChange(e.target.value)}
                  placeholder="No. WA / Member (opsional)"
                  className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-[#3d3028] text-xs"
                />
                <input
                  type="text"
                  value={customerNameInput}
                  onChange={(e) => setCustomerNameInput(e.target.value)}
                  placeholder="Nama (opsional)"
                  className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-[#3d3028] text-xs"
                />
              </div>
              <input
                type="text"
                value={billLabelInput}
                onChange={(e) => setBillLabelInput(e.target.value)}
                placeholder="Label Open Bill (opsional, misal: Meja 2 / Faris)"
                className="mt-2 w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-[#3d3028] text-xs shrink-0"
              />

              <div className="mt-3 space-y-2.5 overflow-y-auto pr-1 flex-1 min-h-[140px] max-h-72 lg:max-h-none">
                {cart.length === 0 ? (
                  <p className="text-sm text-[#9c8977] py-8 text-center">
                    Klik menu di sebelah kiri untuk menambah pesanan.
                  </p>
                ) : (
                  cart.map((item) => {
                    const variantChoices = parseVariantLabels(item.product.variant_info)
                    return (
                      <div
                        key={item.lineId}
                        className="bg-black/40 p-3 rounded-xl border border-[#3d3028] space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-medium">{item.product.name}</p>
                            <p className="text-xs text-[#b8a694]">
                              Subtotal item:{' '}
                              <span style={{ color: activeAccent }} className="font-semibold">
                                {formatRupiah(item.unitPrice * item.qty)}
                              </span>
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => updateQty(item.lineId, -1)}
                              className="w-7 h-7 rounded-lg bg-[#332720] hover:bg-[#42332a] font-bold cursor-pointer"
                            >
                              -
                            </button>
                            <span className="text-sm font-semibold w-5 text-center">{item.qty}</span>
                            <button
                              onClick={() => updateQty(item.lineId, 1)}
                              className="w-7 h-7 rounded-lg bg-[#332720] hover:bg-[#42332a] font-bold cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1.5">
                            {variantChoices.map((v) => (
                              <button
                                key={v}
                                type="button"
                                onClick={() => updateCartVariant(item.lineId, v)}
                                style={
                                  item.selectedVariant === v
                                    ? { backgroundColor: activeAccent, color: accentTextColor }
                                    : undefined
                                }
                                className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
                                  item.selectedVariant === v
                                    ? 'font-semibold'
                                    : 'bg-black/40 text-[#b8a694] border border-[#3d3028] hover:border-[#59463b]'
                                }`}
                              >
                                {v}
                              </button>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleCartServed(item.lineId)}
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                              item.served
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                                : 'bg-amber-950/60 text-amber-300 border border-amber-800/70'
                            }`}
                          >
                            {item.served ? 'Sudah Keluar' : 'Belum Keluar'}
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <label className="text-xs text-[#b8a694]">Harga Item (Rp)</label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={formatThousandsInput(item.unitPrice)}
                            onChange={(e) => updateCartUnitPrice(item.lineId, e.target.value)}
                            style={{ color: activeAccent }}
                            className="w-32 px-2.5 py-1 rounded-lg bg-black/50 border border-[#4a3a30] text-xs font-mono font-semibold text-right focus:outline-none"
                          />
                        </div>

                        <input
                          type="text"
                          value={item.note}
                          onChange={(e) => updateCartNote(item.lineId, e.target.value)}
                          placeholder="Catatan (opsional, misal: less sugar / V60)"
                          className="w-full px-2.5 py-1 rounded-lg bg-black/50 border border-[#3d3028] text-xs text-[#f5ede3] focus:outline-none"
                        />
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#3d3028] space-y-2.5 text-sm shrink-0">
              <div className="flex justify-between text-[#b8a694]">
                <span>Subtotal</span>
                <span>{formatRupiah(subtotal)}</span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <label className="text-[#b8a694]">
                    Diskon (%) {activeEvent ? `• ${activeEvent.name}` : ''}
                  </label>
                  <div className="relative w-28">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="1"
                      value={discountPercentInput}
                      onChange={(e) => handleDiscountPercentChange(e.target.value)}
                      className="w-full pl-2.5 pr-7 py-1.5 rounded-lg bg-black/40 border border-[#4a3a30] text-right"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#b8a694] text-xs font-semibold">
                      %
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex gap-1">
                    {[0, 10, 15, 20].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setDiscountPercentInput(String(pct))}
                        style={
                          discountPercent === pct
                            ? { backgroundColor: activeAccent, color: accentTextColor }
                            : undefined
                        }
                        className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
                          discountPercent === pct
                            ? 'font-semibold'
                            : 'bg-black/40 text-[#b8a694] border border-[#3d3028] hover:border-[#59463b]'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                  {discountAmount > 0 && (
                    <span className="text-xs text-rose-400">
                      -{formatRupiah(discountAmount)}
                    </span>
                  )}
                </div>
              </div>

              <div
                style={{ color: activeAccent }}
                className="flex justify-between text-base font-bold pt-1"
              >
                <span>Total Bayar</span>
                <span>{formatRupiah(grandTotal)}</span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-0.5">
                {(['cash', 'qris', 'transfer'] as const).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`py-2 rounded-lg text-xs font-semibold uppercase cursor-pointer ${
                      paymentMethod === method
                        ? 'bg-[#f5ede3] text-[#16110e]'
                        : 'bg-black/40 text-[#b8a694] border border-[#3d3028]'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>

              {paymentMethod === 'cash' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <label className="text-[#b8a694]">Uang Tunai (Rp)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={amountPaidInput}
                      onChange={(e) => setAmountPaidInput(formatThousandsInput(e.target.value))}
                      placeholder="0"
                      className="w-36 px-2.5 py-1.5 rounded-lg bg-black/40 border border-[#4a3a30] text-right font-mono font-semibold"
                    />
                  </div>
                  <div className="flex justify-between text-xs text-emerald-400">
                    <span>Kembalian</span>
                    <span className="font-semibold">{formatRupiah(changeAmount)}</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={cart.length === 0}
                  onClick={handleSaveOpenBill}
                  className="py-3 rounded-xl bg-black/50 hover:bg-black/70 border border-[#4a3a30] disabled:opacity-40 font-bold text-xs transition cursor-pointer"
                >
                  Simpan Open Bill
                </button>
                <button
                  disabled={cart.length === 0 || isSubmittingOrder}
                  onClick={handleCheckout}
                  style={{ backgroundColor: activeAccent, color: accentTextColor }}
                  className="py-3 rounded-xl disabled:opacity-40 font-bold text-xs transition hover:opacity-90 cursor-pointer"
                >
                  {isSubmittingOrder ? 'Menyimpan...' : 'Bayar & Cetak Struk'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB ABSENSI PEKERJA + REKAP ABSENSI */}
      {activeTab === 'attendance' && (
        <div className="p-6 space-y-6 print:hidden">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div
              style={{ backgroundColor: activeCard }}
              className="border border-[#3d3028] rounded-2xl p-5 space-y-4 h-fit"
            >
              <div>
                <h2 className="font-bold text-lg">Absen Masuk & Pulang</h2>
                <p className="text-xs text-[#b8a694] mt-1">
                  {isSharedOpsSession
                    ? 'Akun operasional bersama aktif: pilih nama pekerja Anda sendiri agar absen tercatat terpisah.'
                    : isManagerOrOwner
                    ? 'Catat jam masuk/pulang untuk diri sendiri maupun staf lain.'
                    : `Akun aktif: ${currentUser.full_name} (${currentUser.role.toUpperCase()}).`}
                </p>
              </div>

              {(isSharedOpsSession || isManagerOrOwner) && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs text-[#b8a694]">
                      {isSharedOpsSession ? 'Pilih Nama Pekerja Anda' : 'Pilih Pekerja / Staf'}
                    </label>
                    {attendanceStaffId && (
                      <button
                        type="button"
                        onClick={() => setAttendanceStaffId('')}
                        className="text-[11px] underline text-[#d8c7b6] hover:text-white cursor-pointer"
                      >
                        Ganti Pekerja
                      </button>
                    )}
                  </div>
                  <select
                    value={attendanceStaffId}
                    onChange={(e) => setAttendanceStaffId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm text-[#f5ede3]"
                  >
                    <option value="">-- Pilih Nama Pekerja --</option>
                    {(isSharedOpsSession ? selectableWorkers : staffList).map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.full_name} ({st.role.toUpperCase()})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs text-[#b8a694] mb-1">Catatan Shift / Keterangan (Opsional)</label>
                <input
                  type="text"
                  value={attendanceNoteInput}
                  onChange={(e) => setAttendanceNoteInput(e.target.value)}
                  placeholder="Misal: Shift Pagi / Opening / Backup"
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
                />
              </div>

              {!targetAttendanceStaff ? (
                <div className="bg-amber-950/35 border border-amber-800/70 rounded-xl p-3 text-xs text-amber-200">
                  Pilih nama pekerja terlebih dahulu untuk melihat status absen dan menekan tombol masuk/pulang.
                </div>
              ) : openAttendanceForSelectedStaff ? (
                <div className="bg-emerald-950/40 border border-emerald-800/70 rounded-xl p-3 text-xs space-y-1">
                  <p className="text-emerald-300 font-semibold">
                    {targetAttendanceStaff.full_name} sedang bertugas sejak {formatTimeOnly(openAttendanceForSelectedStaff.clock_in)}
                  </p>
                  <p className="text-[#b8a694]">
                    Durasi berjalan: {formatWorkDuration(openAttendanceForSelectedStaff.clock_in, null)}
                  </p>
                </div>
              ) : (
                <div className="bg-black/40 border border-[#3d3028] rounded-xl p-3 text-xs text-[#b8a694]">
                  {targetAttendanceStaff.full_name}: <span className="text-[#f5ede3] font-semibold">Belum Absen Masuk</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={!targetAttendanceStaff || Boolean(openAttendanceForSelectedStaff)}
                  onClick={handleAttendanceClockIn}
                  style={{ backgroundColor: activeAccent, color: accentTextColor }}
                  className="py-2.5 px-3 rounded-xl font-bold text-xs disabled:opacity-40 cursor-pointer"
                >
                  Absen Masuk
                </button>
                <button
                  type="button"
                  disabled={!targetAttendanceStaff || !openAttendanceForSelectedStaff}
                  onClick={() => handleAttendanceClockOut(openAttendanceForSelectedStaff)}
                  className="py-2.5 px-3 rounded-xl font-bold text-xs bg-rose-950/80 hover:bg-rose-900 text-rose-200 border border-rose-700/80 disabled:opacity-40 cursor-pointer"
                >
                  Absen Pulang
                </button>
              </div>
            </div>

            <div
              style={{ backgroundColor: activeCard }}
              className="lg:col-span-2 border border-[#3d3028] rounded-2xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-lg">
                    Log Absensi Pekerja ({filteredAttendanceLogs.length})
                  </h2>
                  <p className="text-xs text-[#b8a694]">
                    Sedang bertugas: <span className="text-emerald-400 font-semibold">{activeDutyLogs.length} orang</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={attendanceDateFilter}
                    onChange={(e) => setAttendanceDateFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-[#4a3a30] text-xs text-[#f5ede3]"
                  />
                  {todayKey && (
                    <button
                      type="button"
                      onClick={() =>
                        setAttendanceDateFilter((prev) => (prev === todayKey ? '' : todayKey))
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                        attendanceDateFilter === todayKey
                          ? 'bg-[#f5ede3] text-[#16110e] border-[#f5ede3]'
                          : 'bg-black/40 text-[#d8c7b6] border-[#4a3a30]'
                      }`}
                    >
                      Hari Ini
                    </button>
                  )}
                  <input
                    type="text"
                    value={attendanceSearch}
                    onChange={(e) => setAttendanceSearch(e.target.value)}
                    placeholder="Cari nama pekerja..."
                    className="px-3 py-1.5 rounded-lg bg-black/40 border border-[#4a3a30] text-xs w-44"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#3d3028] text-[#b8a694] text-xs">
                    <tr>
                      <th className="py-2">Pekerja</th>
                      <th className="py-2">Tanggal</th>
                      <th className="py-2">Masuk</th>
                      <th className="py-2">Pulang</th>
                      <th className="py-2">Durasi</th>
                      <th className="py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#3d3028]/70 text-xs">
                    {filteredAttendanceLogs.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-[#9c8977]">
                          Belum ada catatan absensi pada filter yang dipilih.
                        </td>
                      </tr>
                    ) : (
                      filteredAttendanceLogs.map((rec) => {
                        const isOnDuty = rec.clock_out === null
                        return (
                          <tr key={rec.id}>
                            <td className="py-2.5">
                              <p className="font-semibold text-[#f5ede3]">{rec.staff_name}</p>
                              <p className="text-[11px] text-[#b8a694] uppercase">
                                {rec.role}
                                {rec.note ? ` • ${rec.note}` : ''}
                              </p>
                            </td>
                            <td className="py-2.5 text-[#d8c7b6]">{rec.date_key}</td>
                            <td className="py-2.5 font-mono text-emerald-300">
                              {formatTimeOnly(rec.clock_in)}
                            </td>
                            <td className="py-2.5 font-mono">
                              {rec.clock_out ? (
                                <span className="text-[#d8c7b6]">{formatTimeOnly(rec.clock_out)}</span>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700 text-[10px] font-semibold">
                                  Bertugas
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 text-[#f5ede3] font-medium">
                              {formatWorkDuration(rec.clock_in, rec.clock_out)}
                            </td>
                            <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                              {isOnDuty && (
                                <button
                                  type="button"
                                  onClick={() => handleAttendanceClockOut(rec)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-700 font-semibold cursor-pointer"
                                >
                                  Pulangkan
                                </button>
                              )}
                              {isManagerOrOwner && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAttendance(rec)}
                                  className="px-2 py-1 rounded-lg text-[#9c8977] hover:text-rose-400 cursor-pointer"
                                >
                                  Hapus
                                </button>
                              )}
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Panel Rekap Absensi Pekerja (Khusus Manager & Owner) */}
          {isManagerOrOwner && (
            <div
              style={{ backgroundColor: activeCard }}
              className="border border-[#3d3028] rounded-2xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-lg">Rekap Absensi & Total Jam Kerja Pekerja</h2>
                  <p className="text-xs text-[#b8a694]">
                    Akumulasi hari hadir, jumlah shift, dan total durasi kerja per pekerja.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={recapStartDate}
                    onChange={(e) => setRecapStartDate(e.target.value)}
                    title="Dari Tanggal"
                    className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-[#4a3a30] text-xs text-[#f5ede3]"
                  />
                  <span className="text-xs text-[#9c8977]">s/d</span>
                  <input
                    type="date"
                    value={recapEndDate}
                    onChange={(e) => setRecapEndDate(e.target.value)}
                    title="Sampai Tanggal"
                    className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-[#4a3a30] text-xs text-[#f5ede3]"
                  />
                  {(recapStartDate || recapEndDate) && (
                    <button
                      type="button"
                      onClick={() => {
                        setRecapStartDate('')
                        setRecapEndDate('')
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-[#4a3a30] text-xs text-[#d8c7b6] cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyAttendanceRecap}
                    className="px-3 py-1.5 rounded-lg bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-700 text-xs font-semibold cursor-pointer"
                  >
                    Salin Rekap WA
                  </button>
                  <button
                    type="button"
                    onClick={handleExportAttendanceRecapCsv}
                    style={{ backgroundColor: activeAccent, color: accentTextColor }}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                  >
                    Export CSV
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#3d3028] text-[#b8a694] text-xs">
                    <tr>
                      <th className="py-2">Nama Pekerja</th>
                      <th className="py-2">Role</th>
                      <th className="py-2 text-right">Hari Hadir</th>
                      <th className="py-2 text-right">Total Sesi</th>
                      <th className="py-2 text-right">Total Jam Kerja</th>
                      <th className="py-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#3d3028]/70 text-xs">
                    {attendanceRecapSummary.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-5 text-center text-[#9c8977]">
                          Belum ada data rekap absensi pada rentang tanggal yang dipilih.
                        </td>
                      </tr>
                    ) : (
                      attendanceRecapSummary.map((item) => (
                        <tr key={item.staffName}>
                          <td className="py-2.5 font-semibold text-[#f5ede3]">{item.staffName}</td>
                          <td className="py-2.5 uppercase text-[#b8a694]">{item.role}</td>
                          <td className="py-2.5 text-right font-semibold text-[#f5ede3]">
                            {item.totalDays} hari
                          </td>
                          <td className="py-2.5 text-right text-[#d8c7b6]">{item.totalSessions}x</td>
                          <td
                            style={{ color: activeAccent }}
                            className="py-2.5 text-right font-mono font-bold"
                          >
                            {formatMinutesLabel(item.totalMinutes)}
                          </td>
                          <td className="py-2.5 text-right">
                            {item.isCurrentlyActive ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700 text-[10px] font-semibold">
                                Sedang Bertugas
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-[#332720] text-[#b8a694] border border-[#4a3a30] text-[10px]">
                                Off / Selesai
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB EVENT & PROMO OTOMATIS (KHUSUS OWNER) */}
      {activeTab === 'events' && isOwner && (
        <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 print:hidden">
          <form
            onSubmit={handleCreateEvent}
            style={{ backgroundColor: activeCard }}
            className="border border-[#3d3028] rounded-2xl p-5 space-y-4 h-fit"
          >
            <h2 className="font-bold text-lg">Buat Event Baru (Owner)</h2>
            <p className="text-xs text-[#b8a694]">
              Saat event dipilih aktif, seluruh transaksi di kasir otomatis mendapat diskon sesuai persen event tersebut.
            </p>
            <div>
              <label className="block text-xs text-[#b8a694] mb-1">Nama Event</label>
              <input
                type="text"
                required
                value={newEventName}
                onChange={(e) => setNewEventName(e.target.value)}
                placeholder="Contoh: Back to School"
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#b8a694] mb-1">Diskon Otomatis (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                required
                value={newEventDiscount}
                onChange={(e) => setNewEventDiscount(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#b8a694] mb-1">Keterangan / Syarat (Opsional)</label>
              <input
                type="text"
                value={newEventDesc}
                onChange={(e) => setNewEventDesc(e.target.value)}
                placeholder="Misal: Tunjukkan kartu pelajar/mahasiswa"
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
              />
            </div>
            <button
              type="submit"
              style={{ backgroundColor: activeAccent, color: accentTextColor }}
              className="w-full py-2.5 rounded-xl font-semibold text-sm cursor-pointer"
            >
              Simpan Event
            </button>
          </form>

          <div
            style={{ backgroundColor: activeCard }}
            className="lg:col-span-2 border border-[#3d3028] rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="font-bold text-lg">Pilih Event Berjalan</h2>
              {activeEvent && (
                <button
                  type="button"
                  onClick={() => handleSelectActiveEvent(null)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-950 text-rose-300 border border-rose-800 cursor-pointer"
                >
                  Nonaktifkan Event Saat Ini
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {events.map((ev) => {
                const isRunning = activeEvent?.id === ev.id
                return (
                  <div
                    key={ev.id}
                    style={isRunning ? { borderColor: activeAccent } : undefined}
                    className={`bg-black/40 rounded-xl p-4 border flex flex-col justify-between gap-3 ${
                      isRunning ? 'border-2' : 'border-[#3d3028]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-base">{ev.name}</h3>
                        <span
                          style={{ backgroundColor: activeAccent, color: accentTextColor }}
                          className="px-2.5 py-0.5 rounded-full text-xs font-bold"
                        >
                          Diskon {ev.discount_percent}%
                        </span>
                      </div>
                      {ev.description && (
                        <p className="text-xs text-[#b8a694] mt-1.5">{ev.description}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#3d3028]/80">
                      <button
                        type="button"
                        onClick={() => handleSelectActiveEvent(isRunning ? null : ev)}
                        style={
                          isRunning
                            ? { backgroundColor: activeAccent, color: accentTextColor }
                            : undefined
                        }
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          isRunning
                            ? ''
                            : 'bg-[#332720] hover:bg-[#42332a] text-[#f5ede3]'
                        }`}
                      >
                        {isRunning ? 'Sedang Aktif (Klik Matikan)' : 'Aktifkan Event Ini'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteEvent(ev)}
                        className="text-xs text-[#9c8977] hover:text-rose-400 cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB MEMBER & PENGATURAN PROMO */}
      {activeTab === 'members' && (
        <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 print:hidden">
          <div className="space-y-5">
            <form
              onSubmit={handleAddMemberManual}
              style={{ backgroundColor: activeCard }}
              className="border border-[#3d3028] rounded-2xl p-5 space-y-3"
            >
              <h2 className="font-bold text-base">Catat Member Baru</h2>
              <p className="text-xs text-[#b8a694]">
                Saat transaksi di kasir, nomor HP / nama juga otomatis tercatat meski tidak diisi di sini dulu.
              </p>
              <input
                type="text"
                required
                value={newMemberPhone}
                onChange={(e) => setNewMemberPhone(e.target.value)}
                placeholder="Nomor WhatsApp (misal: 0812...)"
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
              />
              <input
                type="text"
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                placeholder="Nama Pelanggan (opsional)"
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
              />
              <button
                type="submit"
                style={{ backgroundColor: activeAccent, color: accentTextColor }}
                className="w-full py-2.5 rounded-xl font-semibold text-xs cursor-pointer"
              >
                Simpan Member
              </button>
            </form>

            {isManagerOrOwner && (
              <div
                style={{ backgroundColor: activeCard }}
                className="border border-[#3d3028] rounded-2xl p-5 space-y-3"
              >
                <h2 className="font-bold text-base">Pengaturan Promo Pembelian ke-N</h2>
                <label className="flex items-center gap-2 text-xs text-[#f5ede3] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={memberPromo.enabled}
                    onChange={(e) =>
                      setMemberPromo((prev) => ({ ...prev, enabled: e.target.checked }))
                    }
                  />
                  Aktifkan notifikasi reward member
                </label>
                <div>
                  <label className="block text-xs text-[#b8a694] mb-1">
                    Target Kelipatan Pembelian (contoh: 10)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={memberPromo.targetCount}
                    onChange={(e) =>
                      setMemberPromo((prev) => ({
                        ...prev,
                        targetCount: Math.max(1, Number(e.target.value) || 10),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-[#b8a694] mb-1">Diskon (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={memberPromo.discountPercent}
                      onChange={(e) =>
                        setMemberPromo((prev) => ({
                          ...prev,
                          discountPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#b8a694] mb-1">Atau Nominal (Rp)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatThousandsInput(memberPromo.discountNominal)}
                      onChange={(e) =>
                        setMemberPromo((prev) => ({
                          ...prev,
                          discountNominal: parseThousandsInput(e.target.value),
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm font-mono text-right"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div
            style={{ backgroundColor: activeCard }}
            className="lg:col-span-2 border border-[#3d3028] rounded-2xl p-5"
          >
            <h2 className="font-bold text-lg mb-4">Daftar Member ({members.length})</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#3d3028] text-[#b8a694] text-xs">
                  <tr>
                    <th className="py-2">Nama</th>
                    <th className="py-2">No. WA</th>
                    <th className="py-2">Transaksi</th>
                    <th className="py-2 text-right">Total Belanja</th>
                    <th className="py-2 text-right">Info WA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#3d3028]/70">
                  {members.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-xs text-[#9c8977]">
                        Belum ada data member tercatat.
                      </td>
                    </tr>
                  ) : (
                    members.map((m) => {
                      const hitTarget =
                        memberPromo.enabled &&
                        memberPromo.targetCount > 0 &&
                        m.visit_count > 0 &&
                        m.visit_count % memberPromo.targetCount === 0
                      const waNum = normalizeWaPhone(m.phone)
                      const msg = encodeURIComponent(
                        hitTarget
                          ? `Halo ${m.name || 'Kak'}, transaksi ke-${m.visit_count} di ${settings.cafe_name} sudah tercapai! Anda berhak mendapat promo/diskon member.`
                          : `Halo ${m.name || 'Kak'}, progres transaksi Anda di ${settings.cafe_name} saat ini ${m.visit_count}x (target promo: ${memberPromo.targetCount}x).`
                      )
                      return (
                        <tr key={m.id}>
                          <td className="py-2.5 font-medium">{m.name || '-'}</td>
                          <td className="py-2.5 font-mono text-xs text-[#d8c7b6]">{m.phone}</td>
                          <td className="py-2.5 text-xs">
                            <span className="font-bold">{m.visit_count}x</span>
                            {hitTarget && (
                              <span className="ml-2 px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700 text-[10px] font-semibold">
                                Target {memberPromo.targetCount}x Tercapai
                              </span>
                            )}
                          </td>
                          <td style={{ color: activeAccent }} className="py-2.5 text-right font-semibold">
                            {formatRupiah(m.total_spend)}
                          </td>
                          <td className="py-2.5 text-right">
                            {waNum ? (
                              <a
                                href={`https://wa.me/${waNum}?text=${msg}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-950 text-emerald-300 border border-emerald-800 hover:bg-emerald-900 inline-block"
                              >
                                Chat WA
                              </a>
                            ) : (
                              <span className="text-xs text-[#9c8977]">-</span>
                            )}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB MENU & VARIAN (MANAGER & OWNER) */}
      {activeTab === 'menu' && isManagerOrOwner && (
        <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 print:hidden">
          <form
            onSubmit={handleAddProduct}
            style={{ backgroundColor: activeCard }}
            className="border border-[#3d3028] rounded-2xl p-5 space-y-4 h-fit"
          >
            <h2 className="font-bold text-lg">Tambah Menu & Varian</h2>
            <div>
              <label className="block text-xs text-[#b8a694] mb-1">Nama Menu</label>
              <input
                type="text"
                required
                value={newProdName}
                onChange={(e) => setNewProdName(e.target.value)}
                placeholder="Contoh: Manual Brew"
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#b8a694] mb-1">Kategori</label>
                <input
                  type="text"
                  value={newProdCategory}
                  onChange={(e) => setNewProdCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-[#b8a694] mb-1">Harga Awal (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={newProdPrice}
                  onChange={(e) => setNewProdPrice(formatThousandsInput(e.target.value))}
                  placeholder="0 (opsional)"
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm font-mono text-right"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#b8a694] mb-1">Varian / Beans (pisah dengan /)</label>
              <input
                type="text"
                value={newProdVariants}
                onChange={(e) => setNewProdVariants(e.target.value)}
                placeholder="Gayo / Kintamani"
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#b8a694] mb-1">HPP (Opsional)</label>
              <input
                type="text"
                inputMode="numeric"
                value={newProdHpp}
                onChange={(e) => setNewProdHpp(formatThousandsInput(e.target.value))}
                placeholder="0 (isi nanti)"
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm font-mono text-right"
              />
            </div>
            <button
              type="submit"
              style={{ backgroundColor: activeAccent, color: accentTextColor }}
              className="w-full py-2.5 rounded-xl font-semibold text-sm cursor-pointer"
            >
              Simpan Menu Baru
            </button>
          </form>

          <div
            style={{ backgroundColor: activeCard }}
            className="lg:col-span-2 border border-[#3d3028] rounded-2xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold text-lg">
                Daftar Menu & Opsi Varian ({filteredManageProducts.length})
              </h2>
              <div className="relative w-full sm:w-64">
                <input
                  type="text"
                  value={manageMenuSearch}
                  onChange={(e) => setManageMenuSearch(e.target.value)}
                  placeholder="Cari menu, kategori, varian..."
                  className="w-full pl-3 pr-8 py-1.5 rounded-lg bg-black/40 border border-[#4a3a30] text-xs text-[#f5ede3] placeholder:text-[#8c7864] focus:outline-none"
                />
                {manageMenuSearch && (
                  <button
                    type="button"
                    onClick={() => setManageMenuSearch('')}
                    aria-label="Hapus pencarian daftar menu"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#b8a694] hover:text-white text-sm font-bold cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-3">
              {filteredManageProducts.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#9c8977]">
                  Tidak ada menu yang cocok dengan pencarian &quot;{manageMenuSearch}&quot;.
                </p>
              ) : (
                filteredManageProducts.map((prod) => (
                  <div
                    key={prod.id}
                    className="bg-black/40 border border-[#3d3028] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <input
                          type="text"
                          defaultValue={prod.name}
                          onBlur={(e) => handleUpdateName(prod, e.target.value)}
                          className="px-2.5 py-1 rounded-lg bg-black/50 border border-[#3d3028] text-sm font-semibold text-[#f5ede3] w-52 focus:outline-none"
                        />
                        <span className="text-[11px] px-2 py-0.5 rounded bg-black/50 text-[#b8a694] border border-[#3d3028]">
                          {prod.category}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-[#b8a694]">Harga:</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            defaultValue={formatThousandsInput(prod.selling_price || 0)}
                            onChange={(e) => {
                              e.target.value = formatThousandsInput(e.target.value)
                            }}
                            onBlur={(e) => handleUpdateSellingPrice(prod, e.target.value)}
                            style={{ color: activeAccent }}
                            className="px-2.5 py-1 rounded-lg bg-black/50 border border-[#3d3028] text-xs font-mono font-semibold w-28 text-right"
                          />
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-[#b8a694]">HPP:</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            defaultValue={formatThousandsInput(prod.hpp || 0)}
                            onChange={(e) => {
                              e.target.value = formatThousandsInput(e.target.value)
                            }}
                            onBlur={(e) => handleUpdateHpp(prod, e.target.value)}
                            className="px-2.5 py-1 rounded-lg bg-black/50 border border-[#3d3028] text-xs font-mono text-[#d8c7b6] w-24 text-right"
                          />
                        </div>

                        <div className="flex items-center gap-1.5 flex-1 min-w-[180px]">
                          <span className="text-xs text-[#b8a694]">Varian:</span>
                          <input
                            type="text"
                            defaultValue={prod.variant_info || ''}
                            placeholder="Gayo / Kintamani"
                            onBlur={(e) => {
                              if (e.target.value !== (prod.variant_info || '')) {
                                handleUpdateVariantInfo(prod, e.target.value)
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-black/50 border border-[#3d3028] text-xs text-[#d8c7b6] flex-1"
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleProductAvailable(prod)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        prod.is_available
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                          : 'bg-[#332720] text-[#b8a694] border border-[#4a3a30]'
                      }`}
                    >
                      {prod.is_available ? 'Tersedia' : 'Nonaktif'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB PENCATATAN PEMBELIAN (MANAGER & OWNER) */}
      {activeTab === 'purchases' && isManagerOrOwner && (
        <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 print:hidden">
          <form
            onSubmit={handleAddPurchase}
            style={{ backgroundColor: activeCard }}
            className="border border-[#3d3028] rounded-2xl p-5 space-y-4 h-fit"
          >
            <h2 className="font-bold text-lg">Catat Pembelian / Belanja</h2>
            <div>
              <label className="block text-xs text-[#b8a694] mb-1">Nama Barang / Bahan</label>
              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="Contoh: Susu UHT Full Cream"
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#b8a694] mb-1">Kategori</label>
                <select
                  value={purchaseCategory}
                  onChange={(e) => setPurchaseCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
                >
                  <option value="Bahan Baku">Bahan Baku</option>
                  <option value="Kemasan">Kemasan</option>
                  <option value="Operasional">Operasional</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#b8a694] mb-1">Total Biaya (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={totalCostInput}
                  onChange={(e) => setTotalCostInput(formatThousandsInput(e.target.value))}
                  placeholder="197.987"
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm font-mono text-right font-semibold"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#b8a694] mb-1">Jumlah</label>
                <input
                  type="number"
                  step="0.1"
                  value={qtyInput}
                  onChange={(e) => setQtyInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-[#b8a694] mb-1">Satuan</label>
                <input
                  type="text"
                  value={unitInput}
                  onChange={(e) => setUnitInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#b8a694] mb-1">Toko / Supplier (Opsional)</label>
              <input
                type="text"
                value={supplierInput}
                onChange={(e) => setSupplierInput(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
              />
            </div>
            <button
              type="submit"
              style={{ backgroundColor: activeAccent, color: accentTextColor }}
              className="w-full py-2.5 rounded-xl font-semibold text-sm cursor-pointer"
            >
              Simpan Pembelian
            </button>
          </form>

          <div
            style={{ backgroundColor: activeCard }}
            className="lg:col-span-2 border border-[#3d3028] rounded-2xl p-5"
          >
            <h2 className="font-bold text-lg mb-4">Riwayat Pembelian Terbaru</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#3d3028] text-[#b8a694] text-xs">
                  <tr>
                    <th className="py-2">Tanggal</th>
                    <th className="py-2">Item</th>
                    <th className="py-2">Kategori</th>
                    <th className="py-2">Qty</th>
                    <th className="py-2 text-right">Biaya</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#3d3028]/70">
                  {purchases.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 text-[#b8a694]">{p.purchase_date}</td>
                      <td className="py-2.5 font-medium">{p.item_name}</td>
                      <td className="py-2.5 text-[#d8c7b6]">{p.category}</td>
                      <td className="py-2.5 text-[#d8c7b6]">
                        {p.quantity} {p.unit}
                      </td>
                      <td style={{ color: activeAccent }} className="py-2.5 text-right font-semibold">
                        {formatRupiah(p.total_cost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB LAPORAN, NERACA BULANAN & DATA SHIFT (MANAGER & OWNER) */}
      {activeTab === 'report' && isManagerOrOwner && (
        <div className="p-6 space-y-6 print:hidden">
          <div
            style={{ backgroundColor: activeCard }}
            className="border border-[#3d3028] rounded-2xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-lg">Neraca Laporan Bulanan</h2>
                <p className="text-xs text-[#b8a694]">
                  Perbandingan omzet penjualan, pengeluaran belanja, arus kas bersih, dan laba kotor HPP tiap bulan.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportMonthlyBalanceCsv}
                style={{ backgroundColor: activeAccent, color: accentTextColor }}
                className="px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer"
              >
                Export CSV Neraca
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#3d3028] text-[#b8a694] text-xs">
                  <tr>
                    <th className="py-2">Bulan</th>
                    <th className="py-2 text-right">Transaksi</th>
                    <th className="py-2 text-right">Omzet Penjualan</th>
                    <th className="py-2 text-right">Total Belanja</th>
                    <th className="py-2 text-right">Arus Kas Bersih</th>
                    <th className="py-2 text-right">Estimasi HPP</th>
                    <th className="py-2 text-right">Laba Kotor (HPP)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#3d3028]/70 text-xs">
                  {monthlyBalanceRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-[#9c8977]">
                        Belum ada data transaksi atau belanja untuk menyusun neraca bulanan.
                      </td>
                    </tr>
                  ) : (
                    monthlyBalanceRows.map((row) => (
                      <tr key={row.monthKey}>
                        <td className="py-2.5 font-semibold text-[#f5ede3]">{row.monthLabel}</td>
                        <td className="py-2.5 text-right text-[#d8c7b6]">{row.orderCount}x</td>
                        <td
                          style={{ color: activeAccent }}
                          className="py-2.5 text-right font-mono font-semibold"
                        >
                          {formatRupiah(row.grossSales)}
                        </td>
                        <td className="py-2.5 text-right font-mono text-rose-400">
                          {formatRupiah(row.totalPurchases)}
                        </td>
                        <td
                          className={`py-2.5 text-right font-mono font-bold ${
                            row.netCashFlow >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {formatRupiah(row.netCashFlow)}
                        </td>
                        <td className="py-2.5 text-right font-mono text-[#d8c7b6]">
                          {formatRupiah(row.totalHpp)}
                        </td>
                        <td
                          className={`py-2.5 text-right font-mono font-semibold ${
                            row.grossProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {formatRupiah(row.grossProfit)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div
            style={{ backgroundColor: activeCard }}
            className="border border-[#3d3028] rounded-2xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-base">Filter Detail Transaksi & Shift</h2>
                <p className="text-xs text-[#b8a694]">
                  Menampilkan data:{' '}
                  <span style={{ color: activeAccent }} className="font-semibold">
                    {reportRangeLabel}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all', label: 'Semua' },
                  { id: 'last_month', label: 'Bulan Kemarin' },
                  { id: 'last_8_months', label: '8 Bulan Terakhir' },
                  { id: 'custom', label: 'Pilih Tanggal' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setReportPreset(opt.id as ReportRangePreset)}
                    style={
                      reportPreset === opt.id
                        ? { backgroundColor: activeAccent, color: accentTextColor }
                        : undefined
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      reportPreset === opt.id
                        ? ''
                        : 'bg-black/40 text-[#d8c7b6] border border-[#4a3a30] hover:border-[#665043]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {reportPreset === 'custom' && (
              <div className="flex flex-wrap items-end gap-3 pt-2 border-t border-[#3d3028]">
                <div>
                  <label className="block text-xs text-[#b8a694] mb-1">Dari Tanggal</label>
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-xs text-[#f5ede3]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#b8a694] mb-1">Sampai Tanggal</label>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-xs text-[#f5ede3]"
                  />
                </div>
                {(customStartDate || customEndDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomStartDate('')
                      setCustomEndDate('')
                    }}
                    className="px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-xs text-[#d8c7b6] cursor-pointer"
                  >
                    Reset Tanggal
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div style={{ backgroundColor: activeCard }} className="border border-[#3d3028] rounded-2xl p-5">
              <p className="text-xs text-[#b8a694]">Total Penjualan ({reportRangeLabel})</p>
              <p style={{ color: activeAccent }} className="text-2xl font-bold mt-1">
                {formatRupiah(totalSales)}
              </p>
            </div>
            <div style={{ backgroundColor: activeCard }} className="border border-[#3d3028] rounded-2xl p-5">
              <p className="text-xs text-[#b8a694]">Total Penjualan Bersih</p>
              <p
                className={`text-2xl font-bold mt-1 ${
                  netSalesAfterPurchases >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatRupiah(netSalesAfterPurchases)}
              </p>
              <p className="text-[11px] text-[#9c8977] mt-1">
                Penjualan − Belanja (Laba HPP: {formatRupiah(grossProfitFromHpp)})
              </p>
            </div>
            <div style={{ backgroundColor: activeCard }} className="border border-[#3d3028] rounded-2xl p-5">
              <p className="text-xs text-[#b8a694]">Estimasi HPP Terjual</p>
              <p className="text-2xl font-bold text-[#f5ede3] mt-1">{formatRupiah(totalOrdersHpp)}</p>
            </div>
            <div style={{ backgroundColor: activeCard }} className="border border-[#3d3028] rounded-2xl p-5">
              <p className="text-xs text-[#b8a694]">Total Pembelian / Belanja</p>
              <p className="text-2xl font-bold text-rose-400 mt-1">{formatRupiah(totalPurchases)}</p>
            </div>
          </div>

          <div style={{ backgroundColor: activeCard }} className="border border-[#3d3028] rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-lg">Data Shift Kasir ({filteredShifts.length})</h2>
                <p className="text-xs text-[#b8a694]">
                  Rekap buka/tutup shift, modal kas awal, serta uang kas aktual saat tutup shift.
                </p>
              </div>
              {activeShift && (
                <button
                  type="button"
                  onClick={handleOpenCloseShiftModal}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-950 text-emerald-300 border border-emerald-700 hover:bg-emerald-900 cursor-pointer"
                >
                  Tutup Shift Aktif Sekarang
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#3d3028] text-[#b8a694] text-xs">
                  <tr>
                    <th className="py-2">Staf / Kasir</th>
                    <th className="py-2">Nama Shift</th>
                    <th className="py-2">Buka Shift</th>
                    <th className="py-2">Tutup Shift</th>
                    <th className="py-2 text-right">Modal Awal</th>
                    <th className="py-2 text-right">Kas Tutup</th>
                    <th className="py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#3d3028]/70 text-xs">
                  {filteredShifts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-5 text-center text-[#9c8977]">
                        Belum ada data shift pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    filteredShifts.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 font-semibold text-[#f5ede3]">{s.staff_name}</td>
                        <td className="py-2.5 text-[#d8c7b6]">{s.shift_label || 'Shift'}</td>
                        <td className="py-2.5 text-[#d8c7b6]">{formatDateTime(s.clock_in)}</td>
                        <td className="py-2.5 text-[#d8c7b6]">
                          {s.clock_out ? formatDateTime(s.clock_out) : '-'}
                        </td>
                        <td className="py-2.5 text-right font-mono text-[#f5ede3]">
                          {formatRupiah(s.opening_cash)}
                        </td>
                        <td
                          style={{ color: activeAccent }}
                          className="py-2.5 text-right font-mono font-semibold"
                        >
                          {typeof s.closing_cash === 'number' ? formatRupiah(s.closing_cash) : '-'}
                        </td>
                        <td className="py-2.5 text-right">
                          {s.status === 'open' ? (
                            <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700 text-[10px] font-bold uppercase">
                              Aktif
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-[#332720] text-[#b8a694] border border-[#4a3a30] text-[10px] font-semibold uppercase">
                              Selesai
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ backgroundColor: activeCard }} className="border border-[#3d3028] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-lg">
                  Riwayat Transaksi & Rincian Item ({filteredOrders.length} transaksi)
                </h2>
                <p className="text-xs text-[#b8a694] mt-0.5">
                  Klik pada item pesanan untuk mengubah status <span className="text-amber-300">[Belum Keluar]</span> menjadi <span className="text-emerald-300">[Sudah Keluar]</span>.
                </p>
              </div>
              <input
                type="text"
                value={reportSearch}
                onChange={(e) => setReportSearch(e.target.value)}
                placeholder="Cari no. order, nama/kasir, atau menu..."
                className="px-3 py-1.5 rounded-lg bg-black/40 border border-[#4a3a30] text-xs w-full sm:w-72"
              />
            </div>

            <div className="space-y-3">
              {filteredOrders.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#9c8977]">
                  Tidak ada transaksi pada periode atau pencarian yang dipilih.
                </p>
              ) : (
                filteredOrders.map((o) => {
                  const items = orderItemsMap[o.id] || []
                  const hasPendingItems = items.some(
                    (it) => !it.product_name.includes('[Sudah Keluar]')
                  )
                  return (
                    <div
                      key={o.id}
                      className="bg-black/40 border border-[#3d3028] rounded-xl p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-[#f5ede3]">{o.order_number}</span>
                          <span className="text-[#b8a694]">• {formatDateTime(o.created_at)}</span>
                          <span className="text-[#d8c7b6]">• Kasir: {o.cashier_name || '-'}</span>
                          {o.customer_name && (
                            <span className="px-2 py-0.5 rounded bg-[#332720] text-[#f5ede3] font-semibold">
                              {o.customer_name}
                            </span>
                          )}
                          {o.event_name && (
                            <span className="text-amber-300">• Event: {o.event_name}</span>
                          )}
                        </div>

                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="uppercase text-xs text-[#b8a694]">{o.payment_method}</span>
                          <span className="font-bold text-sm text-emerald-400">
                            {formatRupiah(o.total_amount)}
                          </span>
                          {items.length > 1 && hasPendingItems && (
                            <button
                              type="button"
                              onClick={() => handleMarkAllOrderItemsServed(o.id)}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-700/80 cursor-pointer"
                            >
                              Tandai Semua Keluar
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={loadingReceiptId === o.id}
                            onClick={() => handleOpenReceiptFromOrder(o)}
                            className="px-2.5 py-1 rounded-lg text-xs font-medium bg-black/50 hover:bg-black/70 text-[#f5ede3] border border-[#4a3a30] cursor-pointer"
                          >
                            {loadingReceiptId === o.id ? 'Memuat...' : 'Lihat Struk'}
                          </button>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#3d3028]/80 text-xs text-[#d8c7b6]">
                        {items.length === 0 ? (
                          <span className="text-[#9c8977] italic">Rincian item belum tercatat</span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {items.map((it, idx) => {
                              const isServed = it.product_name.includes('[Sudah Keluar]')
                              return (
                                <button
                                  key={it.id || idx}
                                  type="button"
                                  onClick={() => handleToggleOrderItemServed(o.id, it, idx)}
                                  title="Klik untuk ubah status keluar / belum keluar"
                                  className={`px-2.5 py-1 rounded-lg border text-left transition cursor-pointer ${
                                    isServed
                                      ? 'bg-emerald-950/70 border-emerald-700/80 text-emerald-200 hover:bg-emerald-900/70'
                                      : 'bg-amber-950/50 border-amber-800/70 text-amber-200 hover:bg-amber-900/60'
                                  }`}
                                >
                                  <strong>{it.qty}x</strong> {it.product_name}
                                  {it.notes ? (
                                    <span className="text-[#b8a694] italic"> ({it.notes})</span>
                                  ) : null}
                                </button>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB CUSTOM TAMPILAN, WARNA LOGO, CREAM & COKLAT, SERTA BENTUK STRUK (KHUSUS OWNER) */}
      {activeTab === 'theme' && isOwner && (
        <div className="p-6 max-w-3xl mx-auto w-full print:hidden">
          <form
            onSubmit={handleSaveThemeSettings}
            style={{ backgroundColor: activeCard }}
            className="border border-[#3d3028] rounded-2xl p-6 space-y-6"
          >
            <div>
              <h2 className="font-bold text-lg">Kustomisasi Brand, Warna Logo & Struk (Owner)</h2>
              <p className="text-xs text-[#b8a694] mt-1">
                Atur identitas café, warna cream & coklat atau warna yang diambil otomatis dari logo, serta ukuran cetakan struk.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#b8a694] mb-1">Nama Café / Brand</label>
                <input
                  type="text"
                  value={cafeNameInput}
                  onChange={(e) => setCafeNameInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs text-[#b8a694] mb-1">Upload Logo (Otomatis Ambil Warna)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoFileUpload}
                  className="w-full text-xs text-[#d8c7b6] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#332720] file:text-[#f5ede3] cursor-pointer"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs text-[#b8a694]">URL / Data Logo</label>
                <div className="flex items-center gap-3">
                  {logoUrlInput && (
                    <>
                      <button
                        type="button"
                        onClick={handleMatchColorsFromCurrentLogo}
                        className="text-xs underline text-[#e6d5c1] hover:text-white cursor-pointer"
                      >
                        Sesuaikan Warna dengan Logo
                      </button>
                      <button
                        type="button"
                        onClick={() => setLogoUrlInput('')}
                        className="text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        Hapus Logo
                      </button>
                    </>
                  )}
                </div>
              </div>
              <input
                type="text"
                value={logoUrlInput}
                onChange={(e) => setLogoUrlInput(e.target.value)}
                placeholder="https://... atau hasil upload gambar di atas"
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-xs"
              />
            </div>

            <div>
              <label className="block text-xs text-[#b8a694] mb-2">Preset Tema Cream & Coklat</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {THEME_PRESETS.map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => {
                      setThemePresetInput(preset.key)
                      setAccentColorInput(preset.accent)
                      setBgColorInput(preset.bg)
                      setCardColorInput(preset.card)
                    }}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      themePresetInput === preset.key
                        ? 'border-[#f5ede3] bg-black/50'
                        : 'border-[#3d3028] bg-black/30 hover:border-[#59463b]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-2">
                      <span style={{ backgroundColor: preset.bg }} className="w-4 h-4 rounded-full border border-[#665043]" />
                      <span style={{ backgroundColor: preset.card }} className="w-4 h-4 rounded-full border border-[#665043]" />
                      <span style={{ backgroundColor: preset.accent }} className="w-4 h-4 rounded-full border border-[#665043]" />
                    </div>
                    <p className="text-xs font-medium">{preset.label}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-[#b8a694] mb-1">Warna Aksen / Tombol</label>
                <div className="flex items-center gap-2 bg-black/40 border border-[#4a3a30] rounded-lg p-1.5">
                  <input
                    type="color"
                    value={accentColorInput}
                    onChange={(e) => {
                      setThemePresetInput('custom')
                      setAccentColorInput(e.target.value)
                    }}
                    className="w-8 h-8 rounded cursor-pointer bg-transparent border-0"
                  />
                  <span className="text-xs font-mono">{accentColorInput}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#b8a694] mb-1">Warna Background Utama</label>
                <div className="flex items-center gap-2 bg-black/40 border border-[#4a3a30] rounded-lg p-1.5">
                  <input
                    type="color"
                    value={bgColorInput}
                    onChange={(e) => {
                      setThemePresetInput('custom')
                      setBgColorInput(e.target.value)
                    }}
                    className="w-8 h-8 rounded cursor-pointer bg-transparent border-0"
                  />
                  <span className="text-xs font-mono">{bgColorInput}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#b8a694] mb-1">Warna Kartu / Panel</label>
                <div className="flex items-center gap-2 bg-black/40 border border-[#4a3a30] rounded-lg p-1.5">
                  <input
                    type="color"
                    value={cardColorInput}
                    onChange={(e) => {
                      setThemePresetInput('custom')
                      setCardColorInput(e.target.value)
                    }}
                    className="w-8 h-8 rounded cursor-pointer bg-transparent border-0"
                  />
                  <span className="text-xs font-mono">{cardColorInput}</span>
                </div>
              </div>
            </div>

            {/* Pengaturan Bentuk & Isi Struk */}
            <div className="pt-5 border-t border-[#3d3028] space-y-4">
              <h3 className="font-bold text-base">Pengaturan Bentuk & Isi Struk</h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#b8a694] mb-1.5">Ukuran Kertas Struk</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['58mm', '80mm'] as const).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setReceiptWidthInput(w)}
                        style={
                          receiptWidthInput === w
                            ? { backgroundColor: activeAccent, color: accentTextColor }
                            : undefined
                        }
                        className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                          receiptWidthInput === w
                            ? ''
                            : 'bg-black/40 text-[#d8c7b6] border border-[#4a3a30]'
                        }`}
                      >
                        Thermal {w}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-end">
                  <label className="flex items-center gap-2.5 bg-black/40 border border-[#4a3a30] rounded-lg px-3.5 py-2.5 w-full cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showLogoOnReceiptInput}
                      onChange={(e) => setShowLogoOnReceiptInput(e.target.checked)}
                      className="w-4 h-4 cursor-pointer"
                    />
                    <span className="text-xs text-[#f5ede3]">Tampilkan Logo di Kepala Struk</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#b8a694] mb-1">Alamat / Lokasi / Info Kontak di Struk</label>
                <input
                  type="text"
                  value={receiptAddressInput}
                  onChange={(e) => setReceiptAddressInput(e.target.value)}
                  placeholder="Contoh: Jl. Jenderal Sudirman, Metro • IG: @niskara.id"
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs text-[#b8a694] mb-1">Pesan Penutup / Footer Struk</label>
                <textarea
                  rows={2}
                  value={receiptFooterInput}
                  onChange={(e) => setReceiptFooterInput(e.target.value)}
                  placeholder="Terima kasih atas kunjungan Anda!"
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-[#4a3a30] text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              style={{ backgroundColor: activeAccent, color: accentTextColor }}
              className="w-full py-3 rounded-xl font-bold text-sm cursor-pointer"
            >
              Simpan Pengaturan Tampilan & Struk
            </button>
          </form>
        </div>
      )}
    </div>
  )
}