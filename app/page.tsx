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

  const [events, setEvents] = useState<CafeEvent[]>([])
  const [activeEvent, setActiveEvent] = useState<CafeEvent | null>(null)
  const [newEventName, setNewEventName] = useState('')
  const [newEventDiscount, setNewEventDiscount] = useState('15')
  const [newEventDesc, setNewEventDesc] = useState('')

  const [members, setMembers] = useState<MemberRecord[]>([])
  const [customerPhoneInput, setCustomerPhoneInput] = useState('')
  const [customerNameInput, setCustomerNameInput] = useState('')
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null)
  const [newMemberName, setNewMemberName] = useState('')
  const [newMemberPhone, setNewMemberPhone] = useState('')
  const [memberPromo, setMemberPromo] = useState<MemberPromoConfig>(DEFAULT_MEMBER_PROMO)

  const [openBills, setOpenBills] = useState<OpenBillRecord[]>([])
  const [activeOpenBillId, setActiveOpenBillId] = useState<string | null>(null)
  const [billLabelInput, setBillLabelInput] = useState('')

  const [cart, setCart] = useState<CartItem[]>([])
  const [discountPercentInput, setDiscountPercentInput] = useState('0')
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'qris' | 'transfer'>('cash')
  const [amountPaidInput, setAmountPaidInput] = useState('')
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null)
  const [loadingReceiptId, setLoadingReceiptId] = useState<string | null>(null)

  const [newProdName, setNewProdName] = useState('')
  const [newProdCategory, setNewProdCategory] = useState('Manual Brew')
  const [newProdVariants, setNewProdVariants] = useState('Gayo / Kintamani')
  const [newProdHpp, setNewProdHpp] = useState('')
  const [newProdPrice, setNewProdPrice] = useState('')
  const [manageMenuSearch, setManageMenuSearch] = useState('')

  const [purchases, setPurchases] = useState<PurchaseRow[]>([])
  const [itemName, setItemName] = useState('')
  const [purchaseCategory, setPurchaseCategory] = useState('Bahan Baku')
  const [qtyInput, setQtyInput] = useState('1')
  const [unitInput, setUnitInput] = useState('pcs')
  const [totalCostInput, setTotalCostInput] = useState('')
  const [supplierInput, setSupplierInput] = useState('')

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
      // Abaikan
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('pos_cafe_open_bills', JSON.stringify(openBills))
    } catch {
      // Abaikan
    }
  }, [openBills])

  useEffect(() => {
    try {
      localStorage.setItem('pos_cafe_members', JSON.stringify(members))
    } catch {
      // Abaikan
    }
  }, [members])

  useEffect(() => {
    try {
      localStorage.setItem('pos_cafe_member_promo', JSON.stringify(memberPromo))
    } catch {
      // Abaikan
    }
  }, [memberPromo])

  useEffect(() => {
    try {
      localStorage.setItem('pos_cafe_attendance', JSON.stringify(attendanceLogs))
    } catch {
      // Abaikan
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

  const handleLoginWithPin = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError('')
    const cleanPin = pinInput.trim()

    if (cleanPin === DEFAULT_OPERATIONAL_USER.pin_code) {
      setCurrentUser(DEFAULT_OPERATIONAL_USER)
      setIsSharedOpsSession(true)
      setActiveTab('pos')
      setPinInput('')
      setStatusMessage('Masuk ke Akun Operasional Harian (default).')
      return
    }

    const { data, error } = await supabase
      .from('staff_profiles')
      .select('id, full_name, pin_code, role')
      .eq('pin_code', cleanPin)
      .eq('is_active', true)
      .maybeSingle()

    if (error || !data) {
      setAuthError('PIN tidak ditemukan atau tidak aktif.')
      return
    }

    setCurrentUser(data as StaffProfile)
    setIsSharedOpsSession(false)
    setActiveTab('pos')
    setPinInput('')
    setStatusMessage(`Selamat datang, ${data.full_name}.`)
  }

  const handleQuickDefaultLogin = () => {
    setAuthError('')
    setPinInput('')
    setCurrentUser(DEFAULT_OPERATIONAL_USER)
    setIsSharedOpsSession(true)
    setActiveTab('pos')
    setStatusMessage('Masuk ke Akun Operasional Harian (default).')
  }

  const handleLogout = () => {
    setCurrentUser(null)
    setIsSharedOpsSession(false)
    setActiveTab('pos')
  }

  const handleAttendanceClockIn = async () => {
    if (!targetAttendanceStaff) {
      setStatusMessage('Pilih nama pekerja terlebih dahulu sebelum Absen Masuk.')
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
    setAttendanceLogs((prev) => [savedRec, ...prev])
    setAttendanceNoteInput('')
    if (isSharedOpsSession) setAttendanceStaffId('')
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

    setAttendanceLogs((prev) =>
      prev.map((row) => (row.id === target.id ? { ...row, clock_out: nowIso, note: updatedNote } : row))
    )

    if (!target.id.startsWith('att-')) {
      await supabase
        .from('attendance_logs')
        .update({ clock_out: nowIso, note: updatedNote })
        .eq('id', target.id)
    }

    setAttendanceNoteInput('')
    if (isSharedOpsSession) setAttendanceStaffId('')
    setStatusMessage(`Absen pulang tercatat atas nama ${target.staff_name} (${formatTimeOnly(nowIso)}).`)
  }

  const handleDeleteAttendance = async (record: AttendanceRecord) => {
    if (!isManagerOrOwner) return
    setAttendanceLogs((prev) => prev.filter((row) => row.id !== record.id))
    if (!record.id.startsWith('att-')) {
      await supabase.from('attendance_logs').delete().eq('id', record.id)
    }
    setStatusMessage(`Riwayat absen ${record.staff_name} dihapus.`)
  }

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentUser) return
    const openingCash = parseThousandsInput(openingCashInput)
    const { data, error } = await supabase
      .from('shifts')
      .insert({
        staff_name: currentUser.full_name,
        shift_label: shiftLabelInput.trim() || 'Shift Reguler',
        opening_cash: openingCash,
        clock_in: new Date().toISOString(),
        status: 'open',
      })
      .select()
      .single()

    if (!error && data) {
      setActiveShift(data)
      setAllShifts((prev) => [data, ...prev])
      setStatusMessage(`Shift dibuka dengan modal awal ${formatRupiah(openingCash)}.`)
    }
  }

  const handleConfirmCloseShift = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeShift) return
    const closingCash = parseThousandsInput(closingCashInput)
    const clockOutIso = new Date().toISOString()

    const { error } = await supabase
      .from('shifts')
      .update({
        closing_cash: closingCash,
        clock_out: clockOutIso,
        status: 'closed',
      })
      .eq('id', activeShift.id)

    if (!error) {
      setAllShifts((prev) =>
        prev.map((s) =>
          s.id === activeShift.id ? { ...s, closing_cash: closingCash, clock_out: clockOutIso, status: 'closed' } : s
        )
      )
      setActiveShift(null)
      setIsCloseShiftModalOpen(false)
      setClosingCashInput('')
      setStatusMessage(`Shift ditutup. Kas akhir: ${formatRupiah(closingCash)}.`)
    }
  }

  const categories = useMemo(() => {
    const cats = Array.from(new Set(products.map((p) => p.category).filter(Boolean)))
    return ['All', ...cats]
  }, [products])

  const filteredPosProducts = useMemo(() => {
    const q = posMenuSearch.trim().toLowerCase()
    return products.filter((p) => {
      if (!p.is_available) return false
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.variant_info || '').toLowerCase().includes(q)
      )
    })
  }, [products, selectedCategory, posMenuSearch])

  const addProductToCart = (product: Product, variantLabel: string) => {
    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.product.id === product.id && item.selectedVariant === variantLabel && !item.note
      )
      if (existingIndex > -1) {
        const copy = [...prev]
        copy[existingIndex] = { ...copy[existingIndex], qty: copy[existingIndex].qty + 1 }
        return copy
      }
      return [
        ...prev,
        {
          lineId: `${product.id}-${variantLabel}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          product,
          selectedVariant: variantLabel,
          unitPrice: product.selling_price,
          note: '',
          qty: 1,
        },
      ]
    })
  }

  const updateCartQty = (lineId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => (item.lineId === lineId ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    )
  }

  const updateCartNote = (lineId: string, note: string) => {
    setCart((prev) => prev.map((item) => (item.lineId === lineId ? { ...item, note } : item)))
  }

  const handleSaveOpenBill = () => {
    if (cart.length === 0) return
    const label =
      billLabelInput.trim() ||
      customerNameInput.trim() ||
      `Bill #${openBills.length + 1}`

    if (activeOpenBillId) {
      setOpenBills((prev) =>
        prev.map((b) =>
          b.id === activeOpenBillId
            ? {
                ...b,
                bill_label: label,
                customer_name: customerNameInput.trim(),
                customer_phone: customerPhoneInput.trim(),
                member_id: selectedMemberId,
                discount_percent: Number(discountPercentInput) || 0,
                items: cart,
              }
            : b
        )
      )
      setStatusMessage(`Open bill "${label}" diperbarui.`)
    } else {
      const newBill: OpenBillRecord = {
        id: `bill-${Date.now()}`,
        bill_label: label,
        customer_name: customerNameInput.trim(),
        customer_phone: customerPhoneInput.trim(),
        member_id: selectedMemberId,
        discount_percent: Number(discountPercentInput) || 0,
        items: cart,
        created_at: new Date().toISOString(),
      }
      setOpenBills((prev) => [newBill, ...prev])
      setStatusMessage(`Pesanan disimpan ke Open Bill "${label}".`)
    }

    setCart([])
    setActiveOpenBillId(null)
    setBillLabelInput('')
  }

  const handleLoadOpenBill = (bill: OpenBillRecord) => {
    setCart(bill.items)
    setActiveOpenBillId(bill.id)
    setBillLabelInput(bill.bill_label)
    setCustomerNameInput(bill.customer_name)
    setCustomerPhoneInput(bill.customer_phone)
    setSelectedMemberId(bill.member_id)
    setDiscountPercentInput(String(bill.discount_percent || 0))
    setStatusMessage(`Open bill "${bill.bill_label}" dimuat ke keranjang.`)
  }

  const handleDeleteOpenBill = (id: string) => {
    setOpenBills((prev) => prev.filter((b) => b.id !== id))
    if (activeOpenBillId === id) setActiveOpenBillId(null)
  }

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0),
    [cart]
  )

  const totalHpp = useMemo(
    () => cart.reduce((sum, item) => sum + (item.product.hpp || 0) * item.qty, 0),
    [cart]
  )

  const activeMember = useMemo(
    () => members.find((m) => m.id === selectedMemberId) || null,
    [members, selectedMemberId]
  )

  const isMemberMilestoneReached = useMemo(() => {
    if (!memberPromo.enabled || !activeMember) return false
    const nextVisit = (activeMember.visit_count || 0) + 1
    return memberPromo.targetCount > 0 && nextVisit % memberPromo.targetCount === 0
  }, [memberPromo, activeMember])

  const discountAmount = useMemo(() => {
    const pct = Math.min(100, Math.max(0, Number(discountPercentInput) || 0))
    let disc = Math.round((subtotal * pct) / 100)
    if (isMemberMilestoneReached) {
      if (memberPromo.mode === 'nominal') {
        disc += Math.min(subtotal - disc, memberPromo.discountNominal || 0)
      } else {
        const extraPct = Math.min(100, Math.max(0, memberPromo.discountPercent || 0))
        disc += Math.round(((subtotal - disc) * extraPct) / 100)
      }
    }
    return Math.min(subtotal, Math.max(0, disc))
  }, [subtotal, discountPercentInput, isMemberMilestoneReached, memberPromo])

  const finalTotal = Math.max(0, subtotal - discountAmount)
  const amountPaidNum = parseThousandsInput(amountPaidInput)
  const changeAmount = paymentMethod === 'cash' ? Math.max(0, amountPaidNum - finalTotal) : 0

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault()
    if (cart.length === 0 || isSubmittingOrder) return
    if (paymentMethod === 'cash' && amountPaidNum < finalTotal) {
      setStatusMessage('Nominal uang tunai kurang dari total bayar.')
      return
    }

    setIsSubmittingOrder(true)
    const nowIso = new Date().toISOString()
    const orderNumber = `ORD-${Date.now().toString().slice(-6)}`
    const cleanPhone = normalizeWaPhone(customerPhoneInput)
    const cleanName = customerNameInput.trim()

    let updatedMemberRecord: MemberRecord | null = null
    if (activeMember || cleanName || cleanPhone) {
      const targetMember =
        activeMember ||
        members.find(
          (m) =>
            (cleanPhone && normalizeWaPhone(m.phone) === cleanPhone) ||
            (cleanName && (m.name || '').toLowerCase() === cleanName.toLowerCase())
        )

      if (targetMember) {
        updatedMemberRecord = {
          ...targetMember,
          name: cleanName || targetMember.name,
          visit_count: (targetMember.visit_count || 0) + 1,
          total_spend: (targetMember.total_spend || 0) + finalTotal,
        }
        setMembers((prev) =>
          prev.map((m) => (m.id === targetMember.id ? updatedMemberRecord! : m))
        )
        await supabase
          .from('members')
          .update({
            name: updatedMemberRecord.name,
            visit_count: updatedMemberRecord.visit_count,
            total_spend: updatedMemberRecord.total_spend,
          })
          .eq('id', targetMember.id)
      } else {
        const createdMember: MemberRecord = {
          id: `mem-${Date.now()}`,
          name: cleanName || null,
          phone: cleanPhone || cleanName,
          visit_count: 1,
          total_spend: finalTotal,
          created_at: nowIso,
        }
        updatedMemberRecord = createdMember
        setMembers((prev) => [createdMember, ...prev])
        await supabase.from('members').insert({
          name: createdMember.name,
          phone: createdMember.phone,
          visit_count: 1,
          total_spend: finalTotal,
        })
      }
    }

    const orderPayload = {
      order_number: orderNumber,
      cashier_name: currentUser?.full_name || 'Operasional Harian',
      customer_name: cleanName || updatedMemberRecord?.name || null,
      customer_phone: cleanPhone || null,
      member_id: updatedMemberRecord?.id || null,
      status: 'paid' as const,
      event_name: activeEvent?.name || null,
      subtotal,
      discount: discountAmount,
      total_amount: finalTotal,
      total_hpp: totalHpp,
      payment_method: paymentMethod,
      amount_paid: paymentMethod === 'cash' ? amountPaidNum : finalTotal,
      change_amount: paymentMethod === 'cash' ? changeAmount : 0,
      created_at: nowIso,
    }

    const { data: insertedOrder, error: orderError } = await supabase
      .from('orders')
      .insert(orderPayload)
      .select()
      .single()

    const savedOrder: OrderRow =
      !orderError && insertedOrder
        ? (insertedOrder as OrderRow)
        : { ...orderPayload, id: `ord-${Date.now()}` }

    const itemsToInsert = cart.map((item) => ({
      order_id: savedOrder.id,
      product_name: `${item.product.name} (${item.selectedVariant}) [Belum Keluar]`,
      qty: item.qty,
      unit_price: item.unitPrice,
      line_total: item.unitPrice * item.qty,
      notes: item.note.trim() || null,
    }))

    const { data: insertedItems } = await supabase
      .from('order_items')
      .insert(itemsToInsert)
      .select('id, order_id, product_name, qty, unit_price, line_total, notes')

    const finalReceiptItems: ReceiptItem[] =
      insertedItems && insertedItems.length > 0
        ? (insertedItems as ReceiptItem[])
        : itemsToInsert.map((it, i) => ({ ...it, id: `${savedOrder.id}-it-${i}` }))

    setOrders((prev) => [savedOrder, ...prev])
    setOrderItemsMap((prev) => ({ ...prev, [savedOrder.id]: finalReceiptItems }))

    if (activeOpenBillId) {
      setOpenBills((prev) => prev.filter((b) => b.id !== activeOpenBillId))
      setActiveOpenBillId(null)
      setBillLabelInput('')
    }

    setReceiptData({
      order: savedOrder,
      items: finalReceiptItems,
      memberVisitCount: updatedMemberRecord?.visit_count,
      rewardUnlocked: isMemberMilestoneReached,
    })

    setCart([])
    setAmountPaidInput('')
    setCustomerNameInput('')
    setCustomerPhoneInput('')
    setSelectedMemberId(null)
    if (!activeEvent) setDiscountPercentInput('0')
    setIsSubmittingOrder(false)
    setStatusMessage(`Transaksi ${orderNumber} berhasil disimpan.`)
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

    setReceiptData({ order, items: orderItems || [] })
    setLoadingReceiptId(null)
  }

  const handleToggleOrderItemServed = async (orderId: string, item: ReceiptItem, idx: number) => {
    const isCurrentlyServed = item.product_name.includes('[Sudah Keluar]')
    const nextTag = isCurrentlyServed ? '[Belum Keluar]' : '[Sudah Keluar]'

    const updatedName =
      item.product_name.includes('[Sudah Keluar]') || item.product_name.includes('[Belum Keluar]')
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
      await supabase.from('order_items').update({ product_name: updatedName }).eq('id', item.id)
    }
  }

  const handleMarkAllOrderItemsServed = async (orderId: string) => {
    const currentList = orderItemsMap[orderId] || []
    if (currentList.length === 0) return

    const updatedList = currentList.map((row) => {
      const nextName =
        row.product_name.includes('[Sudah Keluar]') || row.product_name.includes('[Belum Keluar]')
          ? row.product_name.replace(/\[(Sudah|Belum) Keluar\]/g, '[Sudah Keluar]').trim()
          : `${row.product_name} [Sudah Keluar]`.trim()
      return { ...row, product_name: nextName }
    })

    setOrderItemsMap((prev) => ({ ...prev, [orderId]: updatedList }))

    await Promise.all(
      updatedList
        .filter((row) => row.id)
        .map((row) => supabase.from('order_items').update({ product_name: row.product_name }).eq('id', row.id!))
    )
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
          `${it.qty}x ${it.product_name} = ${formatRupiah(it.line_total)}${it.notes ? ` (${it.notes})` : ''}`
      ),
      `------------------------------`,
      `Total: *${formatRupiah(data.order.total_amount)}* (${data.order.payment_method.toUpperCase()})`,
      settings.receipt_footer || '',
    ].filter(Boolean)

    const encodedText = encodeURIComponent(lines.join('\n'))
    return phone ? `https://wa.me/${phone}?text=${encodedText}` : `https://wa.me/?text=${encodedText}`
  }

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

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isManagerOrOwner || !newProdName.trim()) return
    const hpp = parseThousandsInput(newProdHpp)
    const price = parseThousandsInput(newProdPrice)
    const { data, error } = await supabase
      .from('products')
      .insert({
        name: newProdName.trim(),
        category: newProdCategory.trim() || 'Umum',
        variant_info: newProdVariants.trim() || null,
        hpp,
        selling_price: price,
        is_available: true,
      })
      .select()
      .single()

    if (!error && data) {
      setProducts((prev) => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)))
      setNewProdName('')
      setNewProdHpp('')
      setNewProdPrice('')
      setStatusMessage(`Menu "${data.name}" ditambahkan.`)
    }
  }

  const handleToggleProductAvailability = async (prod: Product) => {
    if (!isManagerOrOwner) return
    const nextVal = !prod.is_available
    setProducts((prev) => prev.map((p) => (p.id === prod.id ? { ...p, is_available: nextVal } : p)))
    await supabase.from('products').update({ is_available: nextVal }).eq('id', prod.id)
  }

  const handleAddPurchase = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isManagerOrOwner || !itemName.trim()) return
    const cost = parseThousandsInput(totalCostInput)
    const qty = Math.max(1, Number(qtyInput) || 1)
    const today = toLocalDateKey(new Date())

    const { data, error } = await supabase
      .from('purchases')
      .insert({
        item_name: itemName.trim(),
        category: purchaseCategory,
        quantity: qty,
        unit: unitInput.trim() || 'pcs',
        total_cost: cost,
        purchase_date: today,
      })
      .select()
      .single()

    if (!error && data) {
      setPurchases((prev) => [data, ...prev])
      setItemName('')
      setTotalCostInput('')
      setSupplierInput('')
      setStatusMessage(`Pembelian "${data.item_name}" dicatat.`)
    }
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
      setEvents((prev) => [data, ...prev])
      setNewEventName('')
      setNewEventDiscount('15')
      setNewEventDesc('')
      setStatusMessage(`Event "${data.name}" dibuat.`)
    }
  }

  const handleSelectActiveEvent = async (ev: CafeEvent | null) => {
    if (!isOwner) return
    setActiveEvent(ev)
    setDiscountPercentInput(ev ? String(ev.discount_percent) : '0')
    await supabase.from('app_settings').upsert({
      ...settings,
      id: 1,
      active_event_id: ev ? ev.id : null,
    })
  }

  const handleDeleteEvent = async (ev: CafeEvent) => {
    if (!isOwner) return
    if (activeEvent?.id === ev.id) await handleSelectActiveEvent(null)
    const { error } = await supabase.from('events').delete().eq('id', ev.id)
    if (!error) setEvents((prev) => prev.filter((item) => item.id !== ev.id))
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
  }

  const handleSaveThemeSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isOwner) return
    const payload: AppSettings = {
      id: 1,
      cafe_name: cafeNameInput.trim() || 'NISKARA COFFEE',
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
      setStatusMessage('Pengaturan tampilan & struk disimpan.')
    } else {
      setStatusMessage(`Gagal menyimpan pengaturan: ${error.message}`)
    }
  }

  const filteredKitchenOrders = useMemo(() => {
    const q = kitchenSearch.trim().toLowerCase()
    return orders.filter((ord) => {
      const items = orderItemsMap[ord.id] || []
      const hasPendingItem = items.some((it) => !it.product_name.includes('[Sudah Keluar]'))
      const allServed = items.length > 0 && !hasPendingItem

      if (kitchenFilter === 'pending' && !hasPendingItem) return false
      if (kitchenFilter === 'done' && !allServed) return false

      if (!q) return true
      const matchOrder =
        ord.order_number.toLowerCase().includes(q) ||
        (ord.customer_name || '').toLowerCase().includes(q)
      const matchItem = items.some((it) => it.product_name.toLowerCase().includes(q))
      return matchOrder || matchItem
    })
  }, [orders, orderItemsMap, kitchenSearch, kitchenFilter])

  const reportRange = useMemo(
    () => getReportDateRange(reportPreset, customStartDate, customEndDate, clientNow),
    [reportPreset, customStartDate, customEndDate, clientNow]
  )

  const filteredOrders = useMemo(() => {
    const q = reportSearch.trim().toLowerCase()
    return orders.filter((ord) => {
      if (!isWithinRange(ord.created_at, reportRange.startDate, reportRange.endDate)) return false
      if (!q) return true
      return (
        ord.order_number.toLowerCase().includes(q) ||
        (ord.customer_name || '').toLowerCase().includes(q) ||
        (ord.cashier_name || '').toLowerCase().includes(q)
      )
    })
  }, [orders, reportSearch, reportRange])

  const filteredPurchases = useMemo(
    () =>
      purchases.filter((p) =>
        isWithinRange(p.purchase_date || p.created_at, reportRange.startDate, reportRange.endDate)
      ),
    [purchases, reportRange]
  )

  const reportSummary = useMemo(() => {
    const grossSales = filteredOrders.reduce((s, o) => s + (o.total_amount || 0), 0)
    const totalHpp = filteredOrders.reduce((s, o) => s + (o.total_hpp || 0), 0)
    const totalPurchases = filteredPurchases.reduce((s, p) => s + (p.total_cost || 0), 0)
    const grossProfit = grossSales - totalHpp
    const netCashFlow = grossSales - totalPurchases
    return { grossSales, totalHpp, totalPurchases, grossProfit, netCashFlow }
  }, [filteredOrders, filteredPurchases])

  const monthlyBalanceRows: MonthlyBalanceRow[] = useMemo(() => {
    const map = new Map<string, MonthlyBalanceRow>()

    const ensureMonth = (key: string, label: string): MonthlyBalanceRow => {
      const existing = map.get(key)
      if (existing) return existing
      const created: MonthlyBalanceRow = {
        monthKey: key,
        monthLabel: label,
        orderCount: 0,
        grossSales: 0,
        totalHpp: 0,
        grossProfit: 0,
        totalPurchases: 0,
        netCashFlow: 0,
      }
      map.set(key, created)
      return created
    }

    for (const ord of filteredOrders) {
      const d = new Date(ord.created_at)
      if (Number.isNaN(d.getTime())) continue
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const label = d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
      const row = ensureMonth(key, label)
      row.orderCount += 1
      row.grossSales += ord.total_amount || 0
      row.totalHpp += ord.total_hpp || 0
    }

    for (const pur of filteredPurchases) {
      const raw = pur.purchase_date || pur.created_at || ''
      const d = new Date(raw.length === 10 ? `${raw}T12:00:00` : raw)
      if (Number.isNaN(d.getTime())) continue
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const label = d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
      const row = ensureMonth(key, label)
      row.totalPurchases += pur.total_cost || 0
    }

    return Array.from(map.values())
      .map((r) => ({
        ...r,
        grossProfit: r.grossSales - r.totalHpp,
        netCashFlow: r.grossSales - r.totalPurchases,
      }))
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
  }, [filteredOrders, filteredPurchases])

  const filteredAttendanceLogs = useMemo(() => {
    const q = attendanceSearch.trim().toLowerCase()
    return attendanceLogs.filter((rec) => {
      if (attendanceDateFilter && rec.date_key !== attendanceDateFilter) return false
      if (!q) return true
      return (
        rec.staff_name.toLowerCase().includes(q) ||
        (rec.note || '').toLowerCase().includes(q)
      )
    })
  }, [attendanceLogs, attendanceDateFilter, attendanceSearch])

  const workerRecapRows = useMemo(() => {
    const start = recapStartDate ? new Date(`${recapStartDate}T00:00:00`) : null
    const end = recapEndDate ? new Date(`${recapEndDate}T23:59:59.999`) : null

    const map = new Map<
      string,
      { staffName: string; totalSessions: number; totalMinutes: number; openSessions: number }
    >()

    for (const rec of attendanceLogs) {
      if (!isWithinRange(rec.clock_in, start, end)) continue
      const key = rec.staff_name.trim()
      const current = map.get(key) || {
        staffName: key,
        totalSessions: 0,
        totalMinutes: 0,
        openSessions: 0,
      }
      current.totalSessions += 1
      if (rec.clock_out) {
        current.totalMinutes += getDurationMinutes(rec.clock_in, rec.clock_out)
      } else {
        current.openSessions += 1
      }
      map.set(key, current)
    }

    return Array.from(map.values()).sort((a, b) => b.totalMinutes - a.totalMinutes)
  }, [attendanceLogs, recapStartDate, recapEndDate])

  const isLightBg = isLightHex(bgColorInput || settings.bg_color)
  const textPrimary = isLightBg ? '#181412' : '#f5efe6'
  const textMuted = isLightBg ? '#5c524a' : '#b8a99a'
  const activeAccent = accentColorInput || settings.accent_color
  const activeBg = bgColorInput || settings.bg_color
  const activeCard = cardColorInput || settings.card_color

 const visibleNavTabs = useMemo<Array<{ id: ActiveTab; label: string }>>(() => {
    const base: Array<{ id: ActiveTab; label: string }> = [
      { id: 'pos', label: 'Kasir (POS)' },
      { id: 'orders', label: 'Pesanan & Status' },
      { id: 'attendance', label: 'Absensi Pekerja' },
      { id: 'members', label: 'Member' },
    ]
    if (isManagerOrOwner) {
      base.push(
        { id: 'menu', label: 'Menu & Varian' },
        { id: 'purchases', label: 'Pembelian' },
        { id: 'report', label: 'Laporan & Neraca' }
      )
    }
    if (isOwner) {
      base.push(
        { id: 'events', label: 'Event' },
        { id: 'theme', label: 'Tampilan & Struk' }
      )
    }
    return base
  }, [isManagerOrOwner, isOwner])

  if (!currentUser) {
    return (
      <div
        className="min-h-screen flex items-center justify-center p-4"
        style={{ backgroundColor: activeBg, color: textPrimary }}
      >
        <div
          className="w-full max-w-md p-6 rounded-2xl border border-white/10 space-y-5"
          style={{ backgroundColor: activeCard }}
        >
          <div>
            <h1 className="text-xl font-bold" style={{ color: activeAccent }}>
              {settings.cafe_name}
            </h1>
            <p className="text-xs mt-1" style={{ color: textMuted }}>
              Masuk ke mode operasional harian atau masukkan PIN staf.
            </p>
          </div>

          <button
            type="button"
            onClick={handleQuickDefaultLogin}
            className="w-full py-3 rounded-xl text-sm font-bold transition"
            style={{ backgroundColor: activeAccent, color: '#16110e' }}
          >
            Masuk Akun Operasional (Default)
          </button>

          <form onSubmit={handleLoginWithPin} className="space-y-3 pt-2 border-t border-white/10">
            <label className="block text-xs font-medium">Atau Login dengan PIN</label>
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Masukkan PIN (0000 untuk default)"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-black/25 border border-white/15 outline-none"
            />
            {authError && <p className="text-xs text-red-400">{authError}</p>}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl text-xs font-semibold border border-white/20"
            >
              Masuk dengan PIN
            </button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div
      className="min-h-screen p-4 md:p-6 transition-colors"
      style={{ backgroundColor: activeBg, color: textPrimary }}
    >
      <header
        className="max-w-7xl mx-auto mb-5 p-4 rounded-2xl border border-white/10 flex flex-wrap items-center justify-between gap-3"
        style={{ backgroundColor: activeCard }}
      >
        <div className="flex items-center gap-3">
          {settings.logo_url && (
            <img
              src={settings.logo_url}
              alt={settings.cafe_name}
              className="w-10 h-10 rounded-xl object-cover border border-white/15"
            />
          )}
          <div>
            <h1 className="text-lg font-bold tracking-wide" style={{ color: activeAccent }}>
              {settings.cafe_name}
            </h1>
            <p className="text-xs" style={{ color: textMuted }}>
              {currentUser.full_name} • {currentUser.role}
              {activeEvent ? ` • Event: ${activeEvent.name} (${activeEvent.discount_percent}%)` : ''}
            </p>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-2">
          {visibleNavTabs.map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="px-3 py-2 rounded-xl text-xs font-semibold border transition"
                style={{
                  backgroundColor: active ? activeAccent : 'transparent',
                  color: active ? '#16110e' : textPrimary,
                  borderColor: active ? activeAccent : 'rgba(255,255,255,0.12)',
                }}
              >
                {tab.label}
              </button>
            )
          })}
          <button
            type="button"
            onClick={handleLogout}
            className="px-3 py-2 rounded-xl text-xs font-medium border border-white/15"
            style={{ color: textMuted }}
          >
            Ganti Akun
          </button>
        </nav>
      </header>

      {statusMessage && (
        <div
          className="max-w-7xl mx-auto mb-4 px-4 py-2.5 rounded-xl text-xs border border-white/15 flex items-center justify-between"
          style={{ backgroundColor: activeCard, color: activeAccent }}
        >
          <span>{statusMessage}</span>
          <button type="button" onClick={() => setStatusMessage('')} className="underline ml-4">
            Tutup
          </button>
        </div>
      )}

      <main className="max-w-7xl mx-auto">
        {activeTab === 'pos' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 space-y-4">
              <div
                className="p-4 rounded-2xl border border-white/10 flex flex-wrap items-center justify-between gap-3"
                style={{ backgroundColor: activeCard }}
              >
                <div className="text-xs">
                  {activeShift ? (
                    <span>
                      Shift Aktif: <b>{activeShift.shift_label || 'Reguler'}</b> ({activeShift.staff_name}) • Modal{' '}
                      {formatRupiah(activeShift.opening_cash)}
                    </span>
                  ) : (
                    <span>Belum ada shift kasir terbuka</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {!activeShift ? (
                    <form onSubmit={handleOpenShift} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={shiftLabelInput}
                        onChange={(e) => setShiftLabelInput(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg text-xs bg-black/25 border border-white/15 w-28"
                      />
                      <input
                        type="text"
                        value={openingCashInput}
                        onChange={(e) => setOpeningCashInput(formatThousandsInput(e.target.value))}
                        placeholder="Modal awal"
                        className="px-2.5 py-1.5 rounded-lg text-xs bg-black/25 border border-white/15 w-28"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg text-xs font-bold"
                        style={{ backgroundColor: activeAccent, color: '#16110e' }}
                      >
                        Buka Shift
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsCloseShiftModalOpen(true)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-white/20"
                    >
                      Tutup Shift
                    </button>
                  )}
                </div>
              </div>

              <div
                className="p-4 rounded-2xl border border-white/10 space-y-3"
                style={{ backgroundColor: activeCard }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold border"
                        style={{
                          backgroundColor: selectedCategory === cat ? activeAccent : 'transparent',
                          color: selectedCategory === cat ? '#16110e' : textPrimary,
                          borderColor: 'rgba(255,255,255,0.12)',
                        }}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={posMenuSearch}
                    onChange={(e) => setPosMenuSearch(e.target.value)}
                    placeholder="Cari menu..."
                    className="px-3 py-1.5 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-1">
                  {filteredPosProducts.map((prod) => {
                    const variants = parseVariantLabels(prod.variant_info)
                    return (
                      <div
                        key={prod.id}
                        className="p-3.5 rounded-xl border border-white/10 bg-black/20 flex flex-col justify-between gap-2.5"
                      >
                        <div>
                          <div className="text-[11px]" style={{ color: textMuted }}>
                            {prod.category}
                          </div>
                          <div className="text-sm font-bold">{prod.name}</div>
                          <div className="text-xs font-semibold mt-0.5" style={{ color: activeAccent }}>
                            {formatRupiah(prod.selling_price)}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {variants.map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() => addProductToCart(prod, v)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-white/15 hover:opacity-90"
                              style={{ backgroundColor: activeAccent, color: '#16110e' }}
                            >
                              + {v}
                            </button>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {openBills.length > 0 && (
                <div
                  className="p-4 rounded-2xl border border-white/10 space-y-2.5"
                  style={{ backgroundColor: activeCard }}
                >
                  <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: activeAccent }}>
                    Open Bill Aktif ({openBills.length})
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {openBills.map((bill) => (
                      <div
                        key={bill.id}
                        className="px-3 py-2 rounded-xl bg-black/25 border border-white/10 flex items-center gap-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => handleLoadOpenBill(bill)}
                          className="font-semibold underline"
                          style={{ color: activeAccent }}
                        >
                          {bill.bill_label} ({bill.items.reduce((s, i) => s + i.qty, 0)} item)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteOpenBill(bill.id)}
                          className="text-red-400 text-[11px]"
                        >
                          Hapus
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={handleCheckout}
              className="p-4 rounded-2xl border border-white/10 space-y-3 h-fit"
              style={{ backgroundColor: activeCard }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold" style={{ color: activeAccent }}>
                  Keranjang Pesanan
                </h2>
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCart([])}
                    className="text-xs text-red-400 underline"
                  >
                    Kosongkan
                  </button>
                )}
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto">
                {cart.length === 0 ? (
                  <p className="text-xs py-6 text-center" style={{ color: textMuted }}>
                    Belum ada item dipilih.
                  </p>
                ) : (
                  cart.map((item) => (
                    <div key={item.lineId} className="p-2.5 rounded-xl bg-black/20 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-bold">
                            {item.product.name} • <span style={{ color: activeAccent }}>{item.selectedVariant}</span>
                          </div>
                          <div style={{ color: textMuted }}>
                            {formatRupiah(item.unitPrice)} x {item.qty} = {formatRupiah(item.unitPrice * item.qty)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.lineId, -1)}
                            className="w-6 h-6 rounded bg-white/10 font-bold"
                          >
                            -
                          </button>
                          <span className="px-1.5 font-semibold">{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.lineId, 1)}
                            className="w-6 h-6 rounded bg-white/10 font-bold"
                          >
                            +
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={item.note}
                        onChange={(e) => updateCartNote(item.lineId, e.target.value)}
                        placeholder="Catatan item (opsional)..."
                        className="w-full px-2.5 py-1 rounded-lg text-[11px] bg-black/25 border border-white/10 outline-none"
                      />
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-white/10 text-xs">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customerNameInput}
                    onChange={(e) => {
                      setCustomerNameInput(e.target.value)
                      setSelectedMemberId(null)
                    }}
                    placeholder="Nama pelanggan / member..."
                    className="flex-1 px-3 py-2 rounded-xl bg-black/25 border border-white/15 outline-none"
                  />
                  {members.length > 0 && (
                    <select
                      value={selectedMemberId || ''}
                      onChange={(e) => {
                        const id = e.target.value || null
                        setSelectedMemberId(id)
                        const found = members.find((m) => m.id === id)
                        if (found) {
                          setCustomerNameInput(found.name || found.phone)
                          if (found.phone && found.phone !== found.name) {
                            setCustomerPhoneInput(found.phone)
                          }
                        }
                      }}
                      className="px-2.5 py-2 rounded-xl bg-black/25 border border-white/15 outline-none max-w-[130px]"
                    >
                      <option value="">Pilih Member</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id} className="bg-[#16110e]">
                          {m.name || m.phone} ({m.visit_count}x)
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <input
                  type="text"
                  value={customerPhoneInput}
                  onChange={(e) => setCustomerPhoneInput(e.target.value)}
                  placeholder="No. WA struk (opsional)"
                  className="w-full px-3 py-2 rounded-xl bg-black/25 border border-white/15 outline-none"
                />

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: textMuted }}>
                      Diskon (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={discountPercentInput}
                      onChange={(e) => setDiscountPercentInput(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl bg-black/25 border border-white/15 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: textMuted }}>
                      Pembayaran
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as 'cash' | 'qris' | 'transfer')}
                      className="w-full px-3 py-1.5 rounded-xl bg-black/25 border border-white/15 outline-none"
                    >
                      <option value="cash" className="bg-[#16110e]">Cash</option>
                      <option value="qris" className="bg-[#16110e]">QRIS</option>
                      <option value="transfer" className="bg-[#16110e]">Transfer</option>
                    </select>
                  </div>
                </div>

                {paymentMethod === 'cash' && (
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: textMuted }}>
                      Uang Diterima
                    </label>
                    <input
                      type="text"
                      value={amountPaidInput}
                      onChange={(e) => setAmountPaidInput(formatThousandsInput(e.target.value))}
                      placeholder="Contoh: 50.000"
                      className="w-full px-3 py-2 rounded-xl bg-black/25 border border-white/15 outline-none"
                    />
                  </div>
                )}

                <div className="pt-2 space-y-1">
                  <div className="flex justify-between">
                    <span style={{ color: textMuted }}>Subtotal</span>
                    <span>{formatRupiah(subtotal)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-400">
                      <span>Diskon</span>
                      <span>-{formatRupiah(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-bold pt-1 border-t border-white/10">
                    <span>Total</span>
                    <span style={{ color: activeAccent }}>{formatRupiah(finalTotal)}</span>
                  </div>
                  {paymentMethod === 'cash' && amountPaidNum > 0 && (
                    <div className="flex justify-between text-xs">
                      <span style={{ color: textMuted }}>Kembalian</span>
                      <span>{formatRupiah(changeAmount)}</span>
                    </div>
                  )}
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleSaveOpenBill}
                    disabled={cart.length === 0}
                    className="px-3 py-2.5 rounded-xl text-xs font-semibold border border-white/20 disabled:opacity-40"
                  >
                    Open Bill
                  </button>
                  <button
                    type="submit"
                    disabled={cart.length === 0 || isSubmittingOrder}
                    className="flex-1 py-2.5 rounded-xl text-xs font-bold disabled:opacity-40"
                    style={{ backgroundColor: activeAccent, color: '#16110e' }}
                  >
                    {isSubmittingOrder ? 'Menyimpan...' : 'Bayar & Cetak Struk'}
                  </button>
                </div>

                {cart.length > 0 && (
                  <input
                    type="text"
                    value={billLabelInput}
                    onChange={(e) => setBillLabelInput(e.target.value)}
                    placeholder="Label open bill (misal: Meja 2 / Rina)..."
                    className="w-full px-3 py-1.5 rounded-xl text-[11px] bg-black/25 border border-white/10 outline-none"
                  />
                )}
              </div>
            </form>
          </div>
        )}

        {activeTab === 'orders' && (
          <section className="space-y-4">
            <div
              className="p-4 rounded-2xl border border-white/10 flex flex-wrap items-center justify-between gap-3"
              style={{ backgroundColor: activeCard }}
            >
              <div>
                <h2 className="text-base font-bold" style={{ color: activeAccent }}>
                  Daftar Pesanan & Status Keluar Menu
                </h2>
                <p className="text-xs" style={{ color: textMuted }}>
                  Pantau pesanan masuk dan tandai item menu yang sudah atau belum keluar.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={kitchenSearch}
                  onChange={(e) => setKitchenSearch(e.target.value)}
                  placeholder="Cari order, nama, atau menu..."
                  className="px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
                />
                {(['all', 'pending', 'done'] as const).map((flt) => (
                  <button
                    key={flt}
                    type="button"
                    onClick={() => setKitchenFilter(flt)}
                    className="px-3 py-2 rounded-xl text-xs font-medium border"
                    style={{
                      backgroundColor: kitchenFilter === flt ? activeAccent : 'transparent',
                      color: kitchenFilter === flt ? '#16110e' : textPrimary,
                      borderColor: 'rgba(255,255,255,0.15)',
                    }}
                  >
                    {flt === 'all' ? 'Semua' : flt === 'pending' ? 'Belum Keluar' : 'Sudah Keluar'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredKitchenOrders.map((ord) => {
                const items = orderItemsMap[ord.id] || []
                const pendingCount = items.filter((it) => !it.product_name.includes('[Sudah Keluar]')).length

                return (
                  <div
                    key={ord.id}
                    className="p-4 rounded-2xl border border-white/10 space-y-3"
                    style={{ backgroundColor: activeCard }}
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
                      <div>
                        <div className="text-sm font-bold">{ord.order_number}</div>
                        <div className="text-xs" style={{ color: textMuted }}>
                          {ord.customer_name || 'Pelanggan Umum'} • {formatDateTime(ord.created_at)}
                        </div>
                      </div>
                      <span
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold"
                        style={{
                          backgroundColor: pendingCount === 0 ? 'rgba(34,197,94,0.2)' : 'rgba(234,179,8,0.2)',
                          color: pendingCount === 0 ? '#86efac' : '#fde047',
                        }}
                      >
                        {pendingCount === 0 ? 'Semua Keluar' : `${pendingCount} Belum Keluar`}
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
                            key={it.id || `${ord.id}-${idx}`}
                            className="flex items-center justify-between gap-2 text-xs bg-black/20 p-2.5 rounded-xl"
                          >
                            <div>
                              <span className="font-semibold">
                                {it.qty}x {cleanTitle}
                              </span>
                              {it.notes && (
                                <span className="block text-[11px]" style={{ color: textMuted }}>
                                  Catatan: {it.notes}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleOrderItemServed(ord.id, it, idx)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border shrink-0"
                              style={{
                                backgroundColor: isServed ? 'rgba(34,197,94,0.18)' : activeAccent,
                                color: isServed ? '#86efac' : '#16110e',
                                borderColor: 'rgba(255,255,255,0.15)',
                              }}
                            >
                              {isServed ? 'Sudah Keluar' : 'Tandai Keluar'}
                            </button>
                          </li>
                        )
                      })}
                    </ul>

                    <div className="flex items-center justify-between pt-2 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => handleMarkAllOrderItemsServed(ord.id)}
                        disabled={pendingCount === 0 || items.length === 0}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-white/15 disabled:opacity-40"
                      >
                        Tandai Semua Sudah Keluar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenReceiptFromOrder(ord)}
                        disabled={loadingReceiptId === ord.id}
                        className="text-xs underline"
                        style={{ color: activeAccent }}
                      >
                        {loadingReceiptId === ord.id ? 'Memuat...' : 'Lihat Struk'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {activeTab === 'members' && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <form
              onSubmit={handleAddMemberManual}
              className="p-4 rounded-2xl border border-white/10 space-y-3 h-fit"
              style={{ backgroundColor: activeCard }}
            >
              <h2 className="text-sm font-bold" style={{ color: activeAccent }}>
                Catat Member Baru
              </h2>
              <div>
                <label className="block text-xs mb-1">Nama Member (Wajib)</label>
                <input
                  type="text"
                  required
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  placeholder="Contoh: Rina / Meja 4"
                  className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs mb-1">Nomor WhatsApp (Opsional)</label>
                <input
                  type="text"
                  value={newMemberPhone}
                  onChange={(e) => setNewMemberPhone(e.target.value)}
                  placeholder="Kosongkan jika tidak perlu"
                  className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl text-xs font-bold"
                style={{ backgroundColor: activeAccent, color: '#16110e' }}
              >
                Simpan Member
              </button>
            </form>

            <div
              className="md:col-span-2 p-4 rounded-2xl border border-white/10 space-y-3"
              style={{ backgroundColor: activeCard }}
            >
              <h2 className="text-sm font-bold" style={{ color: activeAccent }}>
                Daftar Member ({members.length})
              </h2>
              <div className="space-y-2 max-h-[460px] overflow-y-auto">
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-xl bg-black/20 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold">{m.name || m.phone}</div>
                      <div style={{ color: textMuted }}>
                        {m.name && m.phone !== m.name ? `WA: ${m.phone} • ` : ''}
                        Kunjungan: {m.visit_count}x • Total: {formatRupiah(m.total_spend)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'attendance' && (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div
              className="p-4 rounded-2xl border border-white/10 space-y-3 h-fit"
              style={{ backgroundColor: activeCard }}
            >
              <h2 className="text-sm font-bold" style={{ color: activeAccent }}>
                Absensi Masuk & Pulang
              </h2>

              <div>
                <label className="block text-xs mb-1">Pilih Nama Pekerja</label>
                <select
                  value={attendanceStaffId}
                  onChange={(e) => setAttendanceStaffId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
                >
                  <option value="">-- Pilih Nama --</option>
                  {(isManagerOrOwner ? staffList : selectableWorkers).map((s) => (
                    <option key={s.id} value={s.id} className="bg-[#16110e]">
                      {s.full_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs mb-1">Catatan (Opsional)</label>
                <input
                  type="text"
                  value={attendanceNoteInput}
                  onChange={(e) => setAttendanceNoteInput(e.target.value)}
                  placeholder="Misal: Shift pagi / Lembur"
                  className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleAttendanceClockIn}
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold"
                  style={{ backgroundColor: activeAccent, color: '#16110e' }}
                >
                  Absen Masuk
                </button>
                <button
                  type="button"
                  onClick={() => handleAttendanceClockOut()}
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold border border-white/20"
                >
                  Absen Pulang
                </button>
              </div>
            </div>

            <div
              className="lg:col-span-2 p-4 rounded-2xl border border-white/10 space-y-3"
              style={{ backgroundColor: activeCard }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold" style={{ color: activeAccent }}>
                  Riwayat Absensi ({filteredAttendanceLogs.length})
                </h2>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="date"
                    value={attendanceDateFilter}
                    onChange={(e) => setAttendanceDateFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl text-xs bg-black/25 border border-white/15"
                  />
                  <input
                    type="text"
                    value={attendanceSearch}
                    onChange={(e) => setAttendanceSearch(e.target.value)}
                    placeholder="Cari nama..."
                    className="px-3 py-1.5 rounded-xl text-xs bg-black/25 border border-white/15"
                  />
                </div>
              </div>

              <div className="space-y-2 max-h-[420px] overflow-y-auto">
                {filteredAttendanceLogs.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-3 rounded-xl bg-black/20 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold">
                        {rec.staff_name}{' '}
                        <span className="font-normal" style={{ color: textMuted }}>
                          ({rec.date_key})
                        </span>
                      </div>
                      <div style={{ color: textMuted }}>
                        Masuk: {formatTimeOnly(rec.clock_in)} • Pulang:{' '}
                        {rec.clock_out ? formatTimeOnly(rec.clock_out) : 'Belum pulang'} • Durasi:{' '}
                        {formatWorkDuration(rec.clock_in, rec.clock_out)}
                        {rec.note ? ` • ${rec.note}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {!rec.clock_out && (
                        <button
                          type="button"
                          onClick={() => handleAttendanceClockOut(rec)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-white/20"
                        >
                          Pulang
                        </button>
                      )}
                      {isManagerOrOwner && (
                        <button
                          type="button"
                          onClick={() => handleDeleteAttendance(rec)}
                          className="text-red-400 text-[11px] underline"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {isManagerOrOwner && workerRecapRows.length > 0 && (
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold" style={{ color: activeAccent }}>
                      Rekap Jam Kerja Pekerja
                    </h3>
                    <div className="flex gap-2">
                      <input
                        type="date"
                        value={recapStartDate}
                        onChange={(e) => setRecapStartDate(e.target.value)}
                        className="px-2 py-1 rounded-lg text-[11px] bg-black/25 border border-white/15"
                      />
                      <input
                        type="date"
                        value={recapEndDate}
                        onChange={(e) => setRecapEndDate(e.target.value)}
                        className="px-2 py-1 rounded-lg text-[11px] bg-black/25 border border-white/15"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {workerRecapRows.map((r) => (
                      <div key={r.staffName} className="p-2.5 rounded-xl bg-black/20 text-xs">
                        <div className="font-bold">{r.staffName}</div>
                        <div style={{ color: textMuted }}>
                          {r.totalSessions} sesi • Total {formatMinutesLabel(r.totalMinutes)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'menu' && isManagerOrOwner && (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <form
              onSubmit={handleAddProduct}
              className="p-4 rounded-2xl border border-white/10 space-y-3 h-fit"
              style={{ backgroundColor: activeCard }}
            >
              <h2 className="text-sm font-bold" style={{ color: activeAccent }}>
                Tambah Menu Baru
              </h2>
              <input
                type="text"
                required
                value={newProdName}
                onChange={(e) => setNewProdName(e.target.value)}
                placeholder="Nama menu"
                className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
              />
              <input
                type="text"
                value={newProdCategory}
                onChange={(e) => setNewProdCategory(e.target.value)}
                placeholder="Kategori"
                className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
              />
              <input
                type="text"
                value={newProdVariants}
                onChange={(e) => setNewProdVariants(e.target.value)}
                placeholder="Varian (pisah dengan /)"
                className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newProdHpp}
                  onChange={(e) => setNewProdHpp(formatThousandsInput(e.target.value))}
                  placeholder="HPP"
                  className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
                />
                <input
                  type="text"
                  required
                  value={newProdPrice}
                  onChange={(e) => setNewProdPrice(formatThousandsInput(e.target.value))}
                  placeholder="Harga Jual"
                  className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl text-xs font-bold"
                style={{ backgroundColor: activeAccent, color: '#16110e' }}
              >
                Simpan Menu
              </button>
            </form>

            <div
              className="lg:col-span-2 p-4 rounded-2xl border border-white/10 space-y-3"
              style={{ backgroundColor: activeCard }}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold" style={{ color: activeAccent }}>
                  Daftar Menu ({products.length})
                </h2>
                <input
                  type="text"
                  value={manageMenuSearch}
                  onChange={(e) => setManageMenuSearch(e.target.value)}
                  placeholder="Cari menu..."
                  className="px-3 py-1.5 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
                />
              </div>
              <div className="space-y-2 max-h-[440px] overflow-y-auto">
                {products
                  .filter((p) => p.name.toLowerCase().includes(manageMenuSearch.trim().toLowerCase()))
                  .map((p) => (
                    <div
                      key={p.id}
                      className="p-3 rounded-xl bg-black/20 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-bold">
                          {p.name} • <span style={{ color: activeAccent }}>{formatRupiah(p.selling_price)}</span>
                        </div>
                        <div style={{ color: textMuted }}>
                          {p.category} • HPP {formatRupiah(p.hpp)} • Varian: {p.variant_info || 'Default'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleProductAvailability(p)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-white/15"
                      >
                        {p.is_available ? 'Tersedia' : 'Habis'}
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'purchases' && isManagerOrOwner && (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <form
              onSubmit={handleAddPurchase}
              className="p-4 rounded-2xl border border-white/10 space-y-3 h-fit"
              style={{ backgroundColor: activeCard }}
            >
              <h2 className="text-sm font-bold" style={{ color: activeAccent }}>
                Catat Pembelian / Belanja
              </h2>
              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="Nama barang / bahan"
                className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
              />
              <input
                type="text"
                value={purchaseCategory}
                onChange={(e) => setPurchaseCategory(e.target.value)}
                placeholder="Kategori"
                className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={1}
                  value={qtyInput}
                  onChange={(e) => setQtyInput(e.target.value)}
                  placeholder="Qty"
                  className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
                />
                <input
                  type="text"
                  value={unitInput}
                  onChange={(e) => setUnitInput(e.target.value)}
                  placeholder="Satuan"
                  className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
                />
              </div>
              <input
                type="text"
                required
                value={totalCostInput}
                onChange={(e) => setTotalCostInput(formatThousandsInput(e.target.value))}
                placeholder="Total biaya (Rp)"
                className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl text-xs font-bold"
                style={{ backgroundColor: activeAccent, color: '#16110e' }}
              >
                Simpan Pembelian
              </button>
            </form>

            <div
              className="lg:col-span-2 p-4 rounded-2xl border border-white/10 space-y-3"
              style={{ backgroundColor: activeCard }}
            >
              <h2 className="text-sm font-bold" style={{ color: activeAccent }}>
                Riwayat Pembelian ({purchases.length})
              </h2>
              <div className="space-y-2 max-h-[420px] overflow-y-auto">
                {purchases.map((pur) => (
                  <div
                    key={pur.id}
                    className="p-3 rounded-xl bg-black/20 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold">
                        {pur.item_name} ({pur.quantity} {pur.unit})
                      </div>
                      <div style={{ color: textMuted }}>
                        {pur.category} • {pur.purchase_date}
                      </div>
                    </div>
                    <div className="font-bold" style={{ color: activeAccent }}>
                      {formatRupiah(pur.total_cost)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'report' && isManagerOrOwner && (
          <section className="space-y-4">
            <div
              className="p-4 rounded-2xl border border-white/10 flex flex-wrap items-center justify-between gap-3"
              style={{ backgroundColor: activeCard }}
            >
              <div>
                <h2 className="text-base font-bold" style={{ color: activeAccent }}>
                  Laporan Penjualan & Neraca Bulanan
                </h2>
                <p className="text-xs" style={{ color: textMuted }}>
                  {reportRange.label}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                {(['all', 'last_month', 'last_8_months', 'custom'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setReportPreset(p)}
                    className="px-3 py-1.5 rounded-xl border font-semibold"
                    style={{
                      backgroundColor: reportPreset === p ? activeAccent : 'transparent',
                      color: reportPreset === p ? '#16110e' : textPrimary,
                      borderColor: 'rgba(255,255,255,0.15)',
                    }}
                  >
                    {p === 'all'
                      ? 'Semua'
                      : p === 'last_month'
                      ? 'Bulan Kemarin'
                      : p === 'last_8_months'
                      ? '8 Bulan'
                      : 'Custom'}
                  </button>
                ))}
                {reportPreset === 'custom' && (
                  <>
                    <input
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      className="px-2 py-1 rounded-lg bg-black/25 border border-white/15"
                    />
                    <input
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      className="px-2 py-1 rounded-lg bg-black/25 border border-white/15"
                    />
                  </>
                )}
                <button
                  type="button"
                  onClick={() =>
                    downloadCsvFile('neraca-bulanan.csv', [
                      ['Bulan', 'Jumlah Order', 'Omzet', 'HPP', 'Laba Kotor', 'Pembelian', 'Arus Kas Bersih'],
                      ...monthlyBalanceRows.map((r) => [
                        r.monthLabel,
                        String(r.orderCount),
                        String(r.grossSales),
                        String(r.totalHpp),
                        String(r.grossProfit),
                        String(r.totalPurchases),
                        String(r.netCashFlow),
                      ]),
                    ])
                  }
                  className="px-3 py-1.5 rounded-xl border border-white/20 font-semibold"
                >
                  Export CSV
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="p-4 rounded-2xl border border-white/10" style={{ backgroundColor: activeCard }}>
                <div className="text-xs" style={{ color: textMuted }}>Omzet Kotor</div>
                <div className="text-base font-bold mt-1" style={{ color: activeAccent }}>
                  {formatRupiah(reportSummary.grossSales)}
                </div>
              </div>
              <div className="p-4 rounded-2xl border border-white/10" style={{ backgroundColor: activeCard }}>
                <div className="text-xs" style={{ color: textMuted }}>Laba Kotor (vs HPP)</div>
                <div className="text-base font-bold mt-1 text-emerald-400">
                  {formatRupiah(reportSummary.grossProfit)}
                </div>
              </div>
              <div className="p-4 rounded-2xl border border-white/10" style={{ backgroundColor: activeCard }}>
                <div className="text-xs" style={{ color: textMuted }}>Total Pembelian</div>
                <div className="text-base font-bold mt-1 text-amber-300">
                  {formatRupiah(reportSummary.totalPurchases)}
                </div>
              </div>
              <div className="p-4 rounded-2xl border border-white/10" style={{ backgroundColor: activeCard }}>
                <div className="text-xs" style={{ color: textMuted }}>Arus Kas Bersih</div>
                <div className="text-base font-bold mt-1">
                  {formatRupiah(reportSummary.netCashFlow)}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-white/10 overflow-x-auto" style={{ backgroundColor: activeCard }}>
              <h3 className="text-sm font-bold mb-3" style={{ color: activeAccent }}>
                Rekap Neraca Bulanan
              </h3>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-white/10" style={{ color: textMuted }}>
                    <th className="py-2 pr-3">Bulan</th>
                    <th className="py-2 pr-3">Order</th>
                    <th className="py-2 pr-3">Omzet</th>
                    <th className="py-2 pr-3">Laba Kotor</th>
                    <th className="py-2 pr-3">Pembelian</th>
                    <th className="py-2">Arus Kas Bersih</th>
                  </tr>
                </thead>
                <tbody>
                  {monthlyBalanceRows.map((row) => (
                    <tr key={row.monthKey} className="border-b border-white/5">
                      <td className="py-2 pr-3 font-semibold">{row.monthLabel}</td>
                      <td className="py-2 pr-3">{row.orderCount}</td>
                      <td className="py-2 pr-3">{formatRupiah(row.grossSales)}</td>
                      <td className="py-2 pr-3 text-emerald-400">{formatRupiah(row.grossProfit)}</td>
                      <td className="py-2 pr-3 text-amber-300">{formatRupiah(row.totalPurchases)}</td>
                      <td className="py-2 font-bold">{formatRupiah(row.netCashFlow)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-4 rounded-2xl border border-white/10 space-y-3" style={{ backgroundColor: activeCard }}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold" style={{ color: activeAccent }}>
                  Daftar Transaksi ({filteredOrders.length})
                </h3>
                <input
                  type="text"
                  value={reportSearch}
                  onChange={(e) => setReportSearch(e.target.value)}
                  placeholder="Cari no. order / pelanggan..."
                  className="px-3 py-1.5 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
                />
              </div>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {filteredOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-3 rounded-xl bg-black/20 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold">
                        {ord.order_number} • {formatRupiah(ord.total_amount)}
                      </div>
                      <div style={{ color: textMuted }}>
                        {ord.customer_name || 'Umum'} • {ord.payment_method.toUpperCase()} • {formatDateTime(ord.created_at)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenReceiptFromOrder(ord)}
                      className="underline"
                      style={{ color: activeAccent }}
                    >
                      Struk
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'events' && isOwner && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <form
              onSubmit={handleCreateEvent}
              className="p-4 rounded-2xl border border-white/10 space-y-3 h-fit"
              style={{ backgroundColor: activeCard }}
            >
              <h2 className="text-sm font-bold" style={{ color: activeAccent }}>
                Buat Event Diskon
              </h2>
              <input
                type="text"
                required
                value={newEventName}
                onChange={(e) => setNewEventName(e.target.value)}
                placeholder="Nama event"
                className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
              />
              <input
                type="number"
                min={0}
                max={100}
                value={newEventDiscount}
                onChange={(e) => setNewEventDiscount(e.target.value)}
                placeholder="Diskon (%)"
                className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
              />
              <input
                type="text"
                value={newEventDesc}
                onChange={(e) => setNewEventDesc(e.target.value)}
                placeholder="Keterangan (opsional)"
                className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl text-xs font-bold"
                style={{ backgroundColor: activeAccent, color: '#16110e' }}
              >
                Simpan Event
              </button>
            </form>

            <div
              className="md:col-span-2 p-4 rounded-2xl border border-white/10 space-y-3"
              style={{ backgroundColor: activeCard }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold" style={{ color: activeAccent }}>
                  Daftar Event
                </h2>
                {activeEvent && (
                  <button
                    type="button"
                    onClick={() => handleSelectActiveEvent(null)}
                    className="text-xs underline"
                    style={{ color: activeAccent }}
                  >
                    Nonaktifkan Event Aktif
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {events.map((ev) => {
                  const isCurrent = activeEvent?.id === ev.id
                  return (
                    <div
                      key={ev.id}
                      className="p-3 rounded-xl bg-black/20 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-bold">
                          {ev.name} ({ev.discount_percent}%)
                        </div>
                        {ev.description && <div style={{ color: textMuted }}>{ev.description}</div>}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSelectActiveEvent(isCurrent ? null : ev)}
                          className="px-3 py-1 rounded-lg text-[11px] font-semibold"
                          style={{
                            backgroundColor: isCurrent ? activeAccent : 'transparent',
                            color: isCurrent ? '#16110e' : textPrimary,
                            border: '1px solid rgba(255,255,255,0.2)',
                          }}
                        >
                          {isCurrent ? 'Aktif' : 'Aktifkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEvent(ev)}
                          className="text-red-400 text-[11px] underline"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'theme' && isOwner && (
          <form
            onSubmit={handleSaveThemeSettings}
            className="p-5 rounded-2xl border border-white/10 space-y-4 max-w-2xl"
            style={{ backgroundColor: activeCard }}
          >
            <h2 className="text-base font-bold" style={{ color: activeAccent }}>
              Pengaturan Tampilan & Struk
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block mb-1">Nama Café</label>
                <input
                  type="text"
                  value={cafeNameInput}
                  onChange={(e) => setCafeNameInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/25 border border-white/15 outline-none"
                />
              </div>
              <div>
                <label className="block mb-1">Lebar Struk</label>
                <select
                  value={receiptWidthInput}
                  onChange={(e) => setReceiptWidthInput(e.target.value as '58mm' | '80mm')}
                  className="w-full px-3 py-2 rounded-xl bg-black/25 border border-white/15 outline-none"
                >
                  <option value="58mm" className="bg-[#16110e]">58mm</option>
                  <option value="80mm" className="bg-[#16110e]">80mm</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <label className="block">Preset Warna</label>
              <div className="flex flex-wrap gap-2">
                {THEME_PRESETS.map((pr) => (
                  <button
                    key={pr.key}
                    type="button"
                    onClick={() => {
                      setThemePresetInput(pr.key)
                      setBgColorInput(pr.bg)
                      setCardColorInput(pr.card)
                      setAccentColorInput(pr.accent)
                    }}
                    className="px-3 py-1.5 rounded-xl border border-white/15 font-semibold"
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block mb-1">Background</label>
                <input
                  type="color"
                  value={bgColorInput}
                  onChange={(e) => setBgColorInput(e.target.value)}
                  className="w-full h-9 rounded bg-transparent cursor-pointer"
                />
              </div>
              <div>
                <label className="block mb-1">Card</label>
                <input
                  type="color"
                  value={cardColorInput}
                  onChange={(e) => setCardColorInput(e.target.value)}
                  className="w-full h-9 rounded bg-transparent cursor-pointer"
                />
              </div>
              <div>
                <label className="block mb-1">Aksen</label>
                <input
                  type="color"
                  value={accentColorInput}
                  onChange={(e) => setAccentColorInput(e.target.value)}
                  className="w-full h-9 rounded bg-transparent cursor-pointer"
                />
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <label className="block">Upload Logo</label>
              <div className="flex flex-wrap items-center gap-2">
                <input type="file" accept="image/*" onChange={handleLogoFileUpload} />
                {logoUrlInput && (
                  <button
                    type="button"
                    onClick={handleMatchColorsFromCurrentLogo}
                    className="px-3 py-1.5 rounded-lg border border-white/20"
                  >
                    Samakan Warna dari Logo
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block mb-1">Alamat di Struk</label>
                <input
                  type="text"
                  value={receiptAddressInput}
                  onChange={(e) => setReceiptAddressInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/25 border border-white/15 outline-none"
                />
              </div>
              <div>
                <label className="block mb-1">Footer Struk</label>
                <input
                  type="text"
                  value={receiptFooterInput}
                  onChange={(e) => setReceiptFooterInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/25 border border-white/15 outline-none"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={showLogoOnReceiptInput}
                onChange={(e) => setShowLogoOnReceiptInput(e.target.checked)}
              />
              Tampilkan logo di struk
            </label>

            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-xs font-bold"
              style={{ backgroundColor: activeAccent, color: '#16110e' }}
            >
              Simpan Pengaturan
            </button>
          </form>
        )}
      </main>

      {isCloseShiftModalOpen && activeShift && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleConfirmCloseShift}
            className="w-full max-w-sm p-5 rounded-2xl border border-white/15 space-y-3"
            style={{ backgroundColor: activeCard }}
          >
            <h3 className="text-sm font-bold" style={{ color: activeAccent }}>
              Tutup Shift ({activeShift.staff_name})
            </h3>
            <p className="text-xs" style={{ color: textMuted }}>
              Modal awal: {formatRupiah(activeShift.opening_cash)}
            </p>
            <input
              type="text"
              required
              value={closingCashInput}
              onChange={(e) => setClosingCashInput(formatThousandsInput(e.target.value))}
              placeholder="Kas akhir di laci (Rp)"
              className="w-full px-3 py-2 rounded-xl text-xs bg-black/25 border border-white/15 outline-none"
            />
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsCloseShiftModalOpen(false)}
                className="flex-1 py-2 rounded-xl text-xs border border-white/15"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl text-xs font-bold"
                style={{ backgroundColor: activeAccent, color: '#16110e' }}
              >
                Konfirmasi Tutup
              </button>
            </div>
          </form>
        </div>
      )}

      {receiptData && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div
            className="w-full max-w-sm p-5 rounded-2xl border border-white/15 space-y-3 text-xs"
            style={{ backgroundColor: activeCard }}
          >
            <div className="text-center border-b border-white/15 pb-3">
              {settings.show_logo_on_receipt && settings.logo_url && (
                <img
                  src={settings.logo_url}
                  alt={settings.cafe_name}
                  className="w-10 h-10 mx-auto mb-1.5 rounded-lg object-cover"
                />
              )}
              <div className="font-bold text-sm" style={{ color: activeAccent }}>
                {settings.cafe_name}
              </div>
              {settings.receipt_address && (
                <div style={{ color: textMuted }}>{settings.receipt_address}</div>
              )}
              <div className="mt-1" style={{ color: textMuted }}>
                {receiptData.order.order_number} • {formatDateTime(receiptData.order.created_at)}
              </div>
              {receiptData.order.customer_name && (
                <div>Pelanggan: {receiptData.order.customer_name}</div>
              )}
            </div>

            <div className="space-y-1.5 border-b border-white/15 pb-3">
              {receiptData.items.map((it, idx) => (
                <div key={it.id || idx} className="flex justify-between gap-2">
                  <span>
                    {it.qty}x {it.product_name.replace(/\[(Sudah|Belum) Keluar\]/g, '').trim()}
                  </span>
                  <span>{formatRupiah(it.line_total)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-1">
              <div className="flex justify-between font-bold text-sm">
                <span>Total</span>
                <span style={{ color: activeAccent }}>{formatRupiah(receiptData.order.total_amount)}</span>
              </div>
              <div className="flex justify-between" style={{ color: textMuted }}>
                <span>Metode</span>
                <span>{receiptData.order.payment_method.toUpperCase()}</span>
              </div>
            </div>

            <p className="text-center pt-1" style={{ color: textMuted }}>
              {settings.receipt_footer}
            </p>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2 rounded-xl font-semibold border border-white/20"
              >
                Cetak
              </button>
              <a
                href={buildWhatsappReceiptUrl(receiptData)}
                target="_blank"
                rel="noreferrer"
                className="flex-1 py-2 rounded-xl font-semibold text-center"
                style={{ backgroundColor: activeAccent, color: '#16110e' }}
              >
                Kirim WA
              </a>
              <button
                type="button"
                onClick={() => setReceiptData(null)}
                className="w-full py-2 rounded-xl border border-white/15"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}