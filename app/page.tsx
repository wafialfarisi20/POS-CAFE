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
    'pos' | 'orders' | 'attendance' | 'events' | 'menu' | 'purchases' | 'report' | 'members' | 'theme'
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

  // State Pesanan Masuk & Laporan
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [orderItemsMap, setOrderItemsMap] = useState<Record<string, ReceiptItem[]>>({})
  const [kitchenSearch, setKitchenSearch] = useState('')
  const [kitchenFilter, setKitchenFilter] = useState<'all' | 'pending' | 'done'>('all')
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

      if (
        currentUser.role === 'cashier' &&
        !['pos', 'orders', 'attendance', 'members'].includes(activeTab)
      ) {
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

  // Catat member cukup pakai nama (nomor WA opsional)
  const handleAddMemberManual = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedName = newMemberName.trim()
    const cleanPhone = normalizeWaPhone(newMemberPhone)
    if (!trimmedName && !cleanPhone) return

    const existing = members.find(
      (m) =>
        (cleanPhone && normalizeWaPhone(m.phone) === cleanPhone) ||
        (trimmedName && (m.name || '').toLowerCase() === trimmedName.toLowerCase())
    )
    if (existing) {
      setStatusMessage(`Member "${existing.name || existing.phone}" sudah terdaftar.`)
      return
    }

    const displayKey = cleanPhone || trimmedName
    const newRec: MemberRecord = {
      id: `mem-${Date.now()}`,
      name: trimmedName || null,
      phone: displayKey,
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
    setStatusMessage(`Member "${newRec.name || newRec.phone}" berhasil dicatat.`)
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
    }
  }
  if (!error) {
      setSettings(payload)
      setStatusMessage('Pengaturan tampilan UI, logo & bentuk struk berhasil disimpan!')
    } else {
      setStatusMessage(`Gagal menyimpan pengaturan: ${error.message}`) } }  const filteredKitchenOrders = useMemo(() => { const q = kitchenSearch.trim().toLowerCase() return orders.filter((ord) => { const items = orderItemsMap[ord.id] \vert{}\vert{} [] const hasPendingItem = items.some((it) => !it.product_name.includes('[Sudah Keluar]')) const allServed = items.length > 0 && !hasPendingItem  if (kitchenFilter === 'pending' && !hasPendingItem) return false if (kitchenFilter === 'done' && !allServed) return false  if (!q) return true const matchOrder = ord.order_number.toLowerCase().includes(q) \vert{}\vert{} (ord.customer_name \vert{}\vert{} '').toLowerCase().includes(q) const matchItem = items.some((it) => it.product_name.toLowerCase().includes(q)) return matchOrder \vert{}\vert{} matchItem }) }, [orders, orderItemsMap, kitchenSearch, kitchenFilter])  const defaultNavTabs = [ { id: 'pos' as const, label: 'Kasir (POS)' }, { id: 'orders' as const, label: 'Pesanan & Status' }, { id: 'attendance' as const, label: 'Absensi Pekerja' }, { id: 'members' as const, label: 'Member' }, ]  const isLightBg = isLightHex(bgColorInput \vert{}\vert{} settings.bg_color) const textPrimary = isLightBg ? '#181412' : '#f5efe6' const textMuted = isLightBg ? '#5c524a' : '#b8a99a' const activeAccent = accentColorInput \vert{}\vert{} settings.accent_color const activeBg = bgColorInput \vert{}\vert{} settings.bg_color const activeCard = cardColorInput \vert{}\vert{} settings.card_color  return ( <div className="min-h-screen p-4 md:p-6 transition-colors" style={{ backgroundColor: activeBg, color: textPrimary }} > {/* Top Bar Navigasi: tetap muncul di akun default */} <header className="max-w-7xl mx-auto mb-6 p-4 rounded-2xl border border-white/10 flex flex-wrap items-center justify-between gap-3" style={{ backgroundColor: activeCard }} > <div> <h1 className="text-lg font-bold tracking-wide" style={{ color: activeAccent }}> {settings.cafe_name} </h1> <p className="text-xs" style={{ color: textMuted }}> {currentUser ? `${currentUser.full_name} (${currentUser.role})` : 'Mode Operasional'} </p> </div>  <nav className="flex flex-wrap gap-2"> {defaultNavTabs.map((tab) => { const active = activeTab === tab.id return ( <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} className="px-3.5 py-2 rounded-xl text-xs font-semibold border transition" style={{ backgroundColor: active ? activeAccent : 'transparent', color: active ? '#16110e' : textPrimary, borderColor: active ? activeAccent : 'rgba(255,255,255,0.12)', }} > {tab.label} </button> ) })} </nav> </header>  {statusMessage && ( <div className="max-w-7xl mx-auto mb-4 px-4 py-2.5 rounded-xl text-xs border border-white/15 flex items-center justify-between" style={{ backgroundColor: activeCard, color: activeAccent }} > <span>{statusMessage}</span> <button type="button" onClick={() => setStatusMessage('')} className="underline ml-4"> Tutup </button> </div> )}  <main className="max-w-7xl mx-auto"> {/* Tab Pesanan Masuk & Status Keluar (dapat diakses akun default) */} {activeTab === 'orders' && ( <section className="space-y-4"> <div className="p-4 rounded-2xl border border-white/10 flex flex-wrap items-center justify-between gap-3" style={{ backgroundColor: activeCard }} > <div> <h2 className="text-base font-bold" style={{ color: activeAccent }}> Daftar Pesanan & Status Keluar Menu </h2> <p className="text-xs" style={{ color: textMuted }}> Cek pesanan masuk dan tandai menu mana yang sudah atau belum keluar. </p> </div>  <div className="flex flex-wrap gap-2"> <input type="text" value={kitchenSearch} onChange={(e) => setKitchenSearch(e.target.value)} placeholder="Cari no. order, nama, atau menu..." className="px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none" /> {(['all', 'pending', 'done'] as const).map((flt) => ( <button key={flt} type="button" onClick={() => setKitchenFilter(flt)} className="px-3 py-2 rounded-xl text-xs font-medium border" style={{ backgroundColor: kitchenFilter === flt ? activeAccent : 'transparent', color: kitchenFilter === flt ? '#16110e' : textPrimary, borderColor: 'rgba(255,255,255,0.15)', }} > {flt === 'all' ? 'Semua' : flt === 'pending' ? 'Belum Keluar' : 'Sudah Keluar'} </button> ))} </div> </div>  <div className="grid grid-cols-1 md:grid-cols-2 gap-4"> {filteredKitchenOrders.map((ord) => { const items = orderItemsMap[ord.id] \vert{}\vert{} [] const pendingCount = items.filter((it) => !it.product_name.includes('[Sudah Keluar]')).length  return ( <div key={ord.id} className="p-4 rounded-2xl border border-white/10 space-y-3" style={{ backgroundColor: activeCard }} > <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5"> <div> <div className="text-sm font-bold">{ord.order_number}</div> <div className="text-xs" style={{ color: textMuted }}> {ord.customer_name \vert{}\vert{} 'Pelanggan Umum'} • {formatDateTime(ord.created_at)} </div> </div> <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold" style={{ backgroundColor: pendingCount === 0 ? 'rgba(34,197,94,0.2)' : 'rgba(234,179,8,0.2)', color: pendingCount === 0 ? '#86efac' : '#fde047', }} > {pendingCount === 0 ? 'Semua Keluar' : `${pendingCount} Belum Keluar`}
                      </span>
                    </div>

                    <ul className="space-y-2">
                      {items.map((it, idx) => {
                        const isServed = it.product_name.includes('[Sudah Keluar]')
                        const cleanTitle = it.product_name
                          .replace(/\[(Sudah|Belum) Keluar\]/g, '')
                          .trim()

                        return (
                          <li
                            key={it.id || `${ord.id}-${idx}`} className="flex items-center justify-between gap-2 text-xs bg-black/20 p-2.5 rounded-xl" > <div> <span className="font-semibold"> {it.qty}x {cleanTitle} </span> {it.notes && ( <span className="block text-[11px]" style={{ color: textMuted }}> Catatan: {it.notes} </span> )} </div> <button type="button" onClick={() => handleToggleOrderItemServed(ord.id, it, idx)} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border shrink-0" style={{ backgroundColor: isServed ? 'rgba(34,197,94,0.18)' : activeAccent, color: isServed ? '#86efac' : '#16110e', borderColor: 'rgba(255,255,255,0.15)', }} > {isServed ? 'Sudah Keluar' : 'Tandai Keluar'} </button> </li> ) })} </ul>  <div className="flex items-center justify-between pt-2 border-t border-white/10"> <button type="button" onClick={() => handleMarkAllOrderItemsServed(ord.id)} disabled={pendingCount === 0 \vert{}\vert{} items.length === 0} className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-white/15 disabled:opacity-40" > Tandai Semua Sudah Keluar </button> <button type="button" onClick={() => handleOpenReceiptFromOrder(ord)} disabled={loadingReceiptId === ord.id} className="text-xs underline" style={{ color: activeAccent }} > {loadingReceiptId === ord.id ? 'Memuat...' : 'Lihat Struk'} </button> </div> </div> ) })} </div> </section> )}  {/* Tab Member: catat cukup pakai nama (WA opsional) */} {activeTab === 'members' && ( <section className="grid grid-cols-1 md:grid-cols-3 gap-4"> <form onSubmit={handleAddMemberManual} className="p-4 rounded-2xl border border-white/10 space-y-3" style={{ backgroundColor: activeCard }} > <h2 className="text-sm font-bold" style={{ color: activeAccent }}> Catat Member Baru </h2> <div> <label className="block text-xs mb-1">Nama Member (Wajib)</label> <input type="text" required value={newMemberName} onChange={(e) => setNewMemberName(e.target.value)} placeholder="Contoh: Budi / Meja 4" className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none" /> </div> <div> <label className="block text-xs mb-1">Nomor WhatsApp (Opsional)</label> <input type="text" value={newMemberPhone} onChange={(e) => setNewMemberPhone(e.target.value)} placeholder="Kosongkan jika tidak perlu" className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none" /> </div> <button type="submit" className="w-full py-2.5 rounded-xl text-xs font-bold" style={{ backgroundColor: activeAccent, color: '#16110e' }} > Simpan Member </button> </form>  <div className="md:col-span-2 p-4 rounded-2xl border border-white/10 space-y-3" style={{ backgroundColor: activeCard }} > <h2 className="text-sm font-bold" style={{ color: activeAccent }}> Daftar Member ({members.length}) </h2> <div className="space-y-2 max-h-[420px] overflow-y-auto"> {members.map((m) => ( <div key={m.id} className="p-3 rounded-xl bg-black/20 flex items-center justify-between gap-2 text-xs" > <div> <div className="font-bold">{m.name \vert{}\vert{} m.phone}</div> <div style={{ color: textMuted }}> {m.name && m.phone !== m.name ? `WA: ${m.phone} • ` : ''}
                        Kunjungan: {m.visit_count}x • Total: {formatRupiah(m.total_spend)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  )
}