'use client'

import React, { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

type StaffProfile = {
  id: string
  full_name: string
  pin_code: string
  role: 'cashier' | 'manager' | 'owner'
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
  clock_in: string
  status: 'open' | 'closed'
}

type CartItem = {
  lineId: string
  product: Product
  selectedVariant: string
  unitPrice: number
  note: string
  qty: number
}

type OrderRow = {
  id: string
  order_number: string
  cashier_name: string | null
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
  product_name: string
  qty: number
  unit_price: number
  line_total: number
  notes?: string | null
}

type ReceiptData = {
  order: OrderRow
  items: ReceiptItem[]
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

const THEME_PRESETS = [
  {
    key: 'industrial',
    label: 'Industrial Monochrome',
    accent: '#e4e4e7',
    bg: '#09090b',
    card: '#18181b',
  },
  {
    key: 'amber',
    label: 'Warm Espresso Amber',
    accent: '#f59e0b',
    bg: '#0c0a09',
    card: '#1c1917',
  },
  {
    key: 'cream',
    label: 'Cream & Brown Earth',
    accent: '#d6bfa9',
    bg: '#14110f',
    card: '#231e1a',
  },
  {
    key: 'emerald',
    label: 'Matcha Emerald',
    accent: '#34d399',
    bg: '#07110e',
    card: '#11221d',
  },
]

const DEFAULT_SETTINGS: AppSettings = {
  id: 1,
  cafe_name: 'NISKARA COFFEE',
  logo_url: null,
  theme_preset: 'industrial',
  accent_color: '#e4e4e7',
  bg_color: '#09090b',
  card_color: '#18181b',
  active_event_id: null,
  receipt_width: '58mm',
  receipt_address: 'Kota Metro, Lampung',
  receipt_footer: 'Terima kasih atas kunjungan Anda!',
  show_logo_on_receipt: true,
}

const formatRupiah = (amount: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount || 0)

const formatDateTime = (isoString: string) => {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

const getReportDateRange = (
  preset: ReportRangePreset,
  customStart: string,
  customEnd: string,
  now?: Date
): { startDate: Date | null; endDate: Date | null; label: string } => {
  const refDate = now ?? new Date(0)

const baseDate = refDate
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

export default function CafePosPage() {
  const [pinInput, setPinInput] = useState('')
  const [authError, setAuthError] = useState('')
  const [currentUser, setCurrentUser] = useState<StaffProfile | null>(null)

  const [activeTab, setActiveTab] = useState<'pos' | 'menu' | 'events' | 'purchases' | 'report' | 'theme'>('pos')
  const [products, setProducts] = useState<Product[]>([])
  const [selectedCategory, setSelectedCategory] = useState<string>('All')
  const [activeShift, setActiveShift] = useState<Shift | null>(null)
  const [openingCashInput, setOpeningCashInput] = useState('100000')
  const [shiftLabelInput, setShiftLabelInput] = useState('Shift Reguler')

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

  // State Event Promo
  const [events, setEvents] = useState<CafeEvent[]>([])
  const [activeEvent, setActiveEvent] = useState<CafeEvent | null>(null)
  const [newEventName, setNewEventName] = useState('')
  const [newEventDiscount, setNewEventDiscount] = useState('15')
  const [newEventDesc, setNewEventDesc] = useState('')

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

  // State Pencatatan Pembelian
  const [purchases, setPurchases] = useState<PurchaseRow[]>([])
  const [itemName, setItemName] = useState('')
  const [purchaseCategory, setPurchaseCategory] = useState('Bahan Baku')
  const [qtyInput, setQtyInput] = useState('1')
  const [unitInput, setUnitInput] = useState('pcs')
  const [totalCostInput, setTotalCostInput] = useState('')
  const [supplierInput, setSupplierInput] = useState('')

  // State Laporan & Filter Periode
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [reportPreset, setReportPreset] = useState<ReportRangePreset>('all')
  const [customStartDate, setCustomStartDate] = useState('')
  const [customEndDate, setCustomEndDate] = useState('')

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
    const [prodRes, shiftRes, orderRes, purchRes, eventRes, settingRes] = await Promise.all([
      supabase.from('products').select('*').order('name'),
      supabase.from('shifts').select('*').eq('status', 'open').order('clock_in', { ascending: false }).limit(1),
      supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(500),
      supabase.from('purchases').select('*').order('created_at', { ascending: false }).limit(500),
      supabase.from('events').select('*').order('created_at', { ascending: false }),
      supabase.from('app_settings').select('*').eq('id', 1).maybeSingle(),
    ])

    if (prodRes.data) setProducts(prodRes.data)
    if (shiftRes.data && shiftRes.data.length > 0) setActiveShift(shiftRes.data[0])
    else setActiveShift(null)
    if (orderRes.data) setOrders(orderRes.data)
    if (purchRes.data) setPurchases(purchRes.data)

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

  const handleOpenReceiptFromOrder = async (order: OrderRow) => {
    setLoadingReceiptId(order.id)
    const { data: orderItems } = await supabase
      .from('order_items')
      .select('id, product_name, qty, unit_price, line_total, notes')
      .eq('order_id', order.id)

    setReceiptData({
      order,
      items: orderItems || [],
    })
    setLoadingReceiptId(null)
  }

  const handlePrintReceipt = () => {
    window.print()
  }

  const handleSelectActiveEvent = async (ev: CafeEvent | null) => {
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
    if (!newEventName.trim()) return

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
    if (activeEvent?.id === ev.id) {
      await handleSelectActiveEvent(null)
    }
    const { error } = await supabase.from('events').delete().eq('id', ev.id)
    if (!error) {
      setEvents((prev) => prev.filter((item) => item.id !== ev.id))
      setStatusMessage(`Event "${ev.name}" dihapus.`)
    }
  }

  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoUrlInput(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  const handleSaveThemeSettings = async (e: React.FormEvent) => {
    e.preventDefault()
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

  const handlePinLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError('')

    const { data, error } = await supabase
      .from('staff_profiles')
      .select('id, full_name, pin_code, role')
      .eq('pin_code', pinInput.trim())
      .eq('is_active', true)
      .single()

    if (error || !data) {
      setAuthError('PIN tidak ditemukan atau akun tidak aktif.')
      return
    }

    setCurrentUser(data)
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
        opening_cash: Number(openingCashInput) || 0,
        status: 'open',
      })
      .select()
      .single()

    if (!error && data) {
      setActiveShift(data)
      setStatusMessage(`Shift dibuka oleh ${currentUser.full_name}.`)
    }
  }

  const handleCloseShift = async () => {
    if (!activeShift) return
    const closingInput = window.prompt('Masukkan total uang kas aktual di laci saat tutup shift (Rp):', '0')
    if (closingInput === null) return

    const { error } = await supabase
      .from('shifts')
      .update({
        status: 'closed',
        clock_out: new Date().toISOString(),
        closing_cash: Number(closingInput) || 0,
      })
      .eq('id', activeShift.id)

    if (!error) {
      setActiveShift(null)
      setStatusMessage('Shift berhasil ditutup.')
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
          item.note.trim() === ''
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
    const parsedPrice = Math.max(0, Number(rawPrice) || 0)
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

  const updateQty = (lineId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => (item.lineId === lineId ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    )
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
  const amountPaid = paymentMethod === 'cash' ? Number(amountPaidInput) || 0 : grandTotal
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

    const itemsPayload = cart.map((item) => ({
      order_id: createdOrder.id,
      product_id: item.product.id,
      product_name: `${item.product.name} (${item.selectedVariant})`,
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

    setReceiptData({
      order: createdOrder,
      items: insertedItems && insertedItems.length > 0 ? insertedItems : itemsPayload,
    })

    setCart([])
    setDiscountPercentInput(activeEvent ? String(activeEvent.discount_percent) : '0')
    setAmountPaidInput('')
    setIsSubmittingOrder(false)
    setStatusMessage(
      `Transaksi ${orderNumber} tersimpan${activeEvent ? ` (Event: ${activeEvent.name})` : ''}! Kembalian: ${formatRupiah(changeAmount)}`
    )
    await loadInitialData()
  }

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newProdName.trim()) return

    const { error } = await supabase.from('products').insert({
      name: newProdName.trim(),
      category: newProdCategory.trim() || 'Coffee',
      variant_info: newProdVariants.trim() || 'Regular',
      hpp: Number(newProdHpp) || 0,
      selling_price: Number(newProdPrice) || 0,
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
    const nextPrice = Math.max(0, Number(rawPrice) || 0)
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
    const nextHpp = Math.max(0, Number(rawHpp) || 0)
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
    if (!itemName.trim()) return

    const { error } = await supabase.from('purchases').insert({
      item_name: itemName.trim(),
      category: purchaseCategory,
      quantity: Number(qtyInput) || 1,
      unit: unitInput || 'pcs',
      total_cost: Number(totalCostInput) || 0,
      supplier_or_store: supplierInput.trim() || null,
      recorded_by: currentUser?.full_name || 'Staf',
    })

    if (!error) {
      setItemName('')
      setQtyInput('1')
      setTotalCostInput('')
      setSupplierInput('')
      setStatusMessage('Data pembelian berhasil dicatat.')
      await loadInitialData()
    }
  }

  const activeAccent = activeTab === 'theme' ? accentColorInput : settings.accent_color
  const activeBg = activeTab === 'theme' ? bgColorInput : settings.bg_color
  const activeCard = activeTab === 'theme' ? cardColorInput : settings.card_color
  const activeCafeName = activeTab === 'theme' ? cafeNameInput : settings.cafe_name
  const activeLogo = activeTab === 'theme' ? logoUrlInput : settings.logo_url
  const accentTextColor = isLightHex(activeAccent) ? '#09090b' : '#ffffff'

  const effectiveReceiptWidth = activeTab === 'theme' ? receiptWidthInput : settings.receipt_width
  const effectiveReceiptAddress = activeTab === 'theme' ? receiptAddressInput : settings.receipt_address
  const effectiveReceiptFooter = activeTab === 'theme' ? receiptFooterInput : settings.receipt_footer
  const effectiveShowLogoOnReceipt = activeTab === 'theme' ? showLogoOnReceiptInput : settings.show_logo_on_receipt

  const { startDate: reportStart, endDate: reportEnd, label: reportRangeLabel } =
    getReportDateRange(reportPreset, customStartDate, customEndDate)

  const filteredOrders = orders.filter((o) => isWithinRange(o.created_at, reportStart, reportEnd))
  const filteredPurchases = purchases.filter((p) =>
    isWithinRange(p.created_at || p.purchase_date, reportStart, reportEnd)
  )

  const totalSales = filteredOrders.reduce((acc, o) => acc + Number(o.total_amount || 0), 0)
  const totalOrdersHpp = filteredOrders.reduce((acc, o) => acc + Number(o.total_hpp || 0), 0)
  const totalPurchases = filteredPurchases.reduce((acc, p) => acc + Number(p.total_cost || 0), 0)
  const canManageMenu = currentUser?.role === 'owner' || currentUser?.role === 'manager'

  const receiptModalNode = receiptData ? (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 print:static print:bg-white print:p-0">
      <div
        className={`receipt-print-area w-full ${
          effectiveReceiptWidth === '80mm' ? 'max-w-md' : 'max-w-xs'
        } bg-white text-zinc-950 font-mono rounded-2xl p-5 shadow-2xl border border-zinc-200 print:max-w-none print:rounded-none print:border-0 print:shadow-none print:p-2`}
      >
        <div className="text-center border-b border-dashed border-zinc-400 pb-3">
          {effectiveShowLogoOnReceipt && settings.logo_url && (
            <img
              src={settings.logo_url}
              alt={settings.cafe_name}
              className="h-10 w-auto object-contain mx-auto mb-1.5"
            />
          )}
          <h2 className="font-bold text-sm tracking-wide uppercase">{settings.cafe_name}</h2>
          {effectiveReceiptAddress && (
            <p className="text-[11px] text-zinc-600 mt-0.5 leading-snug">{effectiveReceiptAddress}</p>
          )}
          <p className="text-[11px] text-zinc-500 mt-0.5">
            {formatDateTime(receiptData.order.created_at)}
          </p>
        </div>

        <div className="py-2.5 border-b border-dashed border-zinc-400 text-[11px] space-y-1">
          <div className="flex justify-between">
            <span className="text-zinc-500">No. Order</span>
            <span className="font-semibold">{receiptData.order.order_number}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-500">Kasir</span>
            <span>{receiptData.order.cashier_name || '-'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-500">Bayar</span>
            <span className="uppercase font-medium">{receiptData.order.payment_method}</span>
          </div>
          {receiptData.order.event_name && (
            <div className="flex justify-between">
              <span className="text-zinc-500">Event</span>
              <span className="font-semibold">{receiptData.order.event_name}</span>
            </div>
          )}
        </div>

        <div className="py-2.5 border-b border-dashed border-zinc-400 space-y-2 text-[11px]">
          {receiptData.items.map((item, idx) => (
            <div key={item.id || idx} className="space-y-0.5">
              <div className="flex justify-between font-semibold gap-2">
                <span>
                  {item.qty}x {item.product_name}
                </span>
                <span className="shrink-0">{formatRupiah(item.line_total)}</span>
              </div>
              <div className="flex justify-between text-[10px] text-zinc-500 gap-2">
                <span>@{formatRupiah(item.unit_price)}</span>
                {item.notes && <span className="italic text-right">Catatan: {item.notes}</span>}
              </div>
            </div>
          ))}
        </div>

        <div className="py-2.5 border-b border-dashed border-zinc-400 text-[11px] space-y-1">
          <div className="flex justify-between text-zinc-600">
            <span>Subtotal</span>
            <span>{formatRupiah(receiptData.order.subtotal ?? receiptData.order.total_amount)}</span>
          </div>
          {(receiptData.order.discount ?? 0) > 0 && (
            <div className="flex justify-between text-zinc-600">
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
              <div className="flex justify-between text-zinc-600">
                <span>Tunai</span>
                <span>{formatRupiah(receiptData.order.amount_paid ?? receiptData.order.total_amount)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Kembalian</span>
                <span>{formatRupiah(receiptData.order.change_amount ?? 0)}</span>
              </div>
            </>
          )}
        </div>

        <p className="text-center text-[11px] text-zinc-600 pt-3 leading-snug whitespace-pre-line">
          {effectiveReceiptFooter}
        </p>

        <div className="mt-4 flex gap-2 font-sans print:hidden">
          <button
            type="button"
            onClick={handlePrintReceipt}
            className="flex-1 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold cursor-pointer"
          >
            Cetak Struk ({effectiveReceiptWidth})
          </button>
          <button
            type="button"
            onClick={() => setReceiptData(null)}
            className="px-4 py-2.5 rounded-xl bg-zinc-200 hover:bg-zinc-300 text-zinc-900 text-xs font-semibold cursor-pointer"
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
        className="min-h-screen text-stone-100 flex items-center justify-center p-6"
      >
        <div
          style={{ backgroundColor: settings.card_color }}
          className="w-full max-w-md border border-stone-800 rounded-2xl p-8 shadow-xl"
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
          <h1 className="text-2xl font-bold mt-1">Masuk dengan PIN Staf</h1>
          <p className="text-sm text-stone-400 mt-1">
            Masukkan PIN untuk mengakses kasir, event promo, menu, dan laporan.
          </p>

          <form onSubmit={handlePinLogin} className="mt-6 space-y-4">
            <input
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Masukkan PIN"
              className="w-full px-4 py-3 rounded-xl bg-black/40 border border-stone-700 text-center text-xl tracking-[0.4em] focus:outline-none"
            />
            {authError && <p className="text-sm text-red-400">{authError}</p>}
            <button
              type="submit"
              style={{
                backgroundColor: settings.accent_color,
                color: isLightHex(settings.accent_color) ? '#09090b' : '#ffffff',
              }}
              className="w-full py-3 rounded-xl font-semibold transition hover:opacity-90 cursor-pointer"
            >
              Masuk Sistem
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-stone-800 text-xs text-stone-400 space-y-1">
            <p>PIN Awal Uji Coba:</p>
            <p>• Owner: <span className="text-stone-200 font-mono">1111</span></p>
            <p>• Manajer Shift: <span className="text-stone-200 font-mono">2222</span></p>
            <p>• Kasir 1: <span className="text-stone-200 font-mono">1234</span></p>
          </div>
        </div>
      </main>
    )
  }

  const availableProducts = products.filter((p) => p.is_available)
  const categories = ['All', ...Array.from(new Set(availableProducts.map((p) => p.category)))]
  const filteredProducts =
    selectedCategory === 'All'
      ? availableProducts
      : availableProducts.filter((p) => p.category === selectedCategory)

  return (
    <div
      style={{ backgroundColor: activeBg }}
      className="min-h-screen text-stone-100 flex flex-col transition-colors print:bg-white"
    >
      {receiptModalNode}

      {/* Top Bar */}
      <header
        style={{ backgroundColor: activeCard }}
        className="border-b border-stone-800 px-6 py-4 flex flex-wrap items-center justify-between gap-4 print:hidden"
      >
        <div className="flex items-center gap-3">
          {activeLogo && (
            <img
              src={activeLogo}
              alt={activeCafeName}
              className="h-10 w-10 object-contain rounded-lg bg-black/30 p-1 border border-stone-800"
            />
          )}
          <div>
            <span
              style={{ color: activeAccent }}
              className="text-xs uppercase tracking-wider font-semibold"
            >
              {activeCafeName} • {currentUser.role.toUpperCase()} ({currentUser.full_name})
            </span>
            <h1 className="text-lg font-bold">POS Kasir & Operasional</h1>
          </div>
        </div>

        <nav className="flex items-center gap-2 flex-wrap">
          {[
            { id: 'pos', label: 'Kasir (POS)' },
            { id: 'events', label: activeEvent ? `Event: ${activeEvent.name} (${activeEvent.discount_percent}%)` : 'Event' },
            { id: 'menu', label: 'Menu & Varian' },
            { id: 'purchases', label: 'Pembelian' },
            { id: 'report', label: 'Laporan' },
            { id: 'theme', label: 'Tampilan & Struk' },
          ].map((tab) => {
            const isSelected = activeTab === tab.id
            const isEventHighlight = tab.id === 'events' && activeEvent !== null
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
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
                    : 'bg-black/30 text-stone-300 hover:bg-black/50 border border-stone-800'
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
              onClick={handleCloseShift}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-950 text-emerald-300 border border-emerald-700 hover:bg-emerald-900 cursor-pointer"
            >
              Shift Aktif • Tutup
            </button>
          ) : (
            <span className="px-3 py-2 rounded-lg text-xs font-semibold bg-black/40 text-stone-300 border border-stone-700">
              Belum Shift
            </span>
          )}
          <button
            onClick={() => setCurrentUser(null)}
            className="px-3 py-2 rounded-lg text-xs bg-black/40 hover:bg-black/60 text-stone-300 border border-stone-800 cursor-pointer"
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
            <span className="text-stone-400">
              — Diskon otomatis <strong style={{ color: activeAccent }}>{activeEvent.discount_percent}%</strong> berlaku untuk semua transaksi
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleSelectActiveEvent(null)}
            className="text-xs underline text-stone-300 hover:text-white cursor-pointer"
          >
            Matikan Event
          </button>
        </div>
      )}

      {statusMessage && (
        <div className="bg-white/5 border-b border-stone-800 px-6 py-2 text-xs sm:text-sm text-stone-200 flex justify-between items-center gap-3 print:hidden">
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
          className="mx-6 mt-6 border border-stone-800 rounded-2xl p-5 print:hidden"
        >
          <h2 style={{ color: activeAccent }} className="font-semibold">
            Buka Shift & Modal Kas Awal
          </h2>
          <form onSubmit={handleOpenShift} className="mt-3 flex flex-wrap gap-3 items-end">
            <div>
              <label className="block text-xs text-stone-400 mb-1">Nama Shift</label>
              <input
                type="text"
                value={shiftLabelInput}
                onChange={(e) => setShiftLabelInput(e.target.value)}
                className="px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-stone-400 mb-1">Modal Kas Awal (Rp)</label>
              <input
                type="number"
                value={openingCashInput}
                onChange={(e) => setOpeningCashInput(e.target.value)}
                className="px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm"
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
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 p-6 print:hidden">
          <div className="lg:col-span-2 space-y-4">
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
                      : 'text-stone-300 border border-stone-800 hover:border-stone-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {filteredProducts.map((product) => {
                const variantList = parseVariantLabels(product.variant_info)
                return (
                  <button
                    key={product.id}
                    onClick={() => addToCart(product)}
                    style={{ backgroundColor: activeCard }}
                    className="text-left hover:opacity-90 border border-stone-800 rounded-2xl p-4 transition flex flex-col justify-between cursor-pointer"
                  >
                    <div>
                      <span className="text-[11px] uppercase tracking-wider text-stone-400">
                        {product.category}
                      </span>
                      <h3 className="font-semibold text-base mt-1">{product.name}</h3>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {variantList.map((v) => (
                          <span
                            key={v}
                            className="text-[11px] px-2 py-0.5 rounded bg-black/40 text-stone-300 border border-stone-800"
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
          </div>

          <div
            style={{ backgroundColor: activeCard }}
            className="border border-stone-800 rounded-2xl p-5 flex flex-col justify-between"
          >
            <div>
              <h2 className="font-bold text-lg border-b border-stone-800 pb-3">
                Pesanan Aktif ({cart.reduce((s, i) => s + i.qty, 0)} item)
              </h2>

              <div className="mt-4 space-y-3 max-h-80 overflow-y-auto pr-1">
                {cart.length === 0 ? (
                  <p className="text-sm text-stone-500 py-8 text-center">
                    Klik menu di sebelah kiri untuk menambah pesanan.
                  </p>
                ) : (
                  cart.map((item) => {
                    const variantChoices = parseVariantLabels(item.product.variant_info)
                    return (
                      <div
                        key={item.lineId}
                        className="bg-black/40 p-3 rounded-xl border border-stone-800 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-medium">{item.product.name}</p>
                            <p className="text-xs text-stone-400">
                              Subtotal item:{' '}
                              <span style={{ color: activeAccent }} className="font-semibold">
                                {formatRupiah(item.unitPrice * item.qty)}
                              </span>
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => updateQty(item.lineId, -1)}
                              className="w-7 h-7 rounded-lg bg-stone-800 hover:bg-stone-700 font-bold cursor-pointer"
                            >
                              -
                            </button>
                            <span className="text-sm font-semibold w-5 text-center">{item.qty}</span>
                            <button
                              onClick={() => updateQty(item.lineId, 1)}
                              className="w-7 h-7 rounded-lg bg-stone-800 hover:bg-stone-700 font-bold cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>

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
                                  : 'bg-black/40 text-stone-400 border border-stone-800 hover:border-stone-700'
                              }`}
                            >
                              {v}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <label className="text-xs text-stone-400">Harga Item (Rp)</label>
                          <input
                            type="number"
                            min={0}
                            value={item.unitPrice}
                            onChange={(e) => updateCartUnitPrice(item.lineId, e.target.value)}
                            style={{ color: activeAccent }}
                            className="w-32 px-2.5 py-1 rounded-lg bg-black/50 border border-stone-700 text-xs font-semibold text-right focus:outline-none"
                          />
                        </div>

                        <input
                          type="text"
                          value={item.note}
                          onChange={(e) => updateCartNote(item.lineId, e.target.value)}
                          placeholder="Catatan (opsional, misal: less sugar / V60)"
                          className="w-full px-2.5 py-1 rounded-lg bg-black/50 border border-stone-800 text-xs text-stone-200 focus:outline-none"
                        />
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-stone-800 space-y-3 text-sm">
              <div className="flex justify-between text-stone-400">
                <span>Subtotal</span>
                <span>{formatRupiah(subtotal)}</span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <label className="text-stone-400">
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
                      className="w-full pl-2.5 pr-7 py-1.5 rounded-lg bg-black/40 border border-stone-700 text-right"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 text-xs font-semibold">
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
                            : 'bg-black/40 text-stone-400 border border-stone-800 hover:border-stone-700'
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

              <div className="grid grid-cols-3 gap-2 pt-1">
                {(['cash', 'qris', 'transfer'] as const).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`py-2 rounded-lg text-xs font-semibold uppercase cursor-pointer ${
                      paymentMethod === method
                        ? 'bg-stone-100 text-stone-950'
                        : 'bg-black/40 text-stone-400 border border-stone-800'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>

              {paymentMethod === 'cash' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <label className="text-stone-400">Uang Tunai</label>
                    <input
                      type="number"
                      value={amountPaidInput}
                      onChange={(e) => setAmountPaidInput(e.target.value)}
                      placeholder="0"
                      className="w-36 px-2.5 py-1.5 rounded-lg bg-black/40 border border-stone-700 text-right"
                    />
                  </div>
                  <div className="flex justify-between text-xs text-emerald-400">
                    <span>Kembalian</span>
                    <span>{formatRupiah(changeAmount)}</span>
                  </div>
                </div>
              )}

              <button
                disabled={cart.length === 0 || isSubmittingOrder}
                onClick={handleCheckout}
                style={{ backgroundColor: activeAccent, color: accentTextColor }}
                className="w-full py-3 rounded-xl disabled:opacity-40 font-bold transition hover:opacity-90 cursor-pointer"
              >
                {isSubmittingOrder ? 'Menyimpan...' : 'Simpan & Tampilkan Struk'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MENU EVENT & PROMO OTOMATIS */}
      {activeTab === 'events' && (
        <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 print:hidden">
          <form
            onSubmit={handleCreateEvent}
            style={{ backgroundColor: activeCard }}
            className="border border-stone-800 rounded-2xl p-5 space-y-4 h-fit"
          >
            <h2 className="font-bold text-lg">Buat Event Baru</h2>
            <p className="text-xs text-stone-400">
              Saat event dipilih aktif, seluruh transaksi di kasir otomatis mendapat diskon sesuai persen event tersebut.
            </p>
            <div>
              <label className="block text-xs text-stone-400 mb-1">Nama Event</label>
              <input
                type="text"
                required
                value={newEventName}
                onChange={(e) => setNewEventName(e.target.value)}
                placeholder="Contoh: Back to School"
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-stone-400 mb-1">Diskon Otomatis (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                required
                value={newEventDiscount}
                onChange={(e) => setNewEventDiscount(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-stone-400 mb-1">Keterangan / Syarat (Opsional)</label>
              <input
                type="text"
                value={newEventDesc}
                onChange={(e) => setNewEventDesc(e.target.value)}
                placeholder="Misal: Tunjukkan kartu pelajar/mahasiswa"
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm"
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
            className="lg:col-span-2 border border-stone-800 rounded-2xl p-5 space-y-4"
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
                      isRunning ? 'border-2' : 'border-stone-800'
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
                        <p className="text-xs text-stone-400 mt-1.5">{ev.description}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-800/80">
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
                            : 'bg-stone-800 hover:bg-stone-700 text-stone-100'
                        }`}
                      >
                        {isRunning ? 'Sedang Aktif (Klik Matikan)' : 'Aktifkan Event Ini'}
                      </button>

                      {canManageMenu && (
                        <button
                          type="button"
                          onClick={() => handleDeleteEvent(ev)}
                          className="text-xs text-stone-500 hover:text-rose-400 cursor-pointer"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MENU & VARIAN */}
      {activeTab === 'menu' && (
        <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 print:hidden">
          <form
            onSubmit={handleAddProduct}
            style={{ backgroundColor: activeCard }}
            className="border border-stone-800 rounded-2xl p-5 space-y-4 h-fit"
          >
            <h2 className="font-bold text-lg">Tambah Menu & Varian</h2>
            {!canManageMenu && (
              <p className="text-xs text-amber-400">
                Mode lihat saja: ubah/tambah menu disarankan memakai akun Manager atau Owner.
              </p>
            )}
            <div>
              <label className="block text-xs text-stone-400 mb-1">Nama Menu</label>
              <input
                type="text"
                required
                disabled={!canManageMenu}
                value={newProdName}
                onChange={(e) => setNewProdName(e.target.value)}
                placeholder="Contoh: Manual Brew"
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm disabled:opacity-50"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-stone-400 mb-1">Kategori</label>
                <input
                  type="text"
                  disabled={!canManageMenu}
                  value={newProdCategory}
                  onChange={(e) => setNewProdCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-400 mb-1">Harga Awal (Rp)</label>
                <input
                  type="number"
                  disabled={!canManageMenu}
                  value={newProdPrice}
                  onChange={(e) => setNewProdPrice(e.target.value)}
                  placeholder="0 (opsional)"
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm disabled:opacity-50"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-stone-400 mb-1">Varian / Beans (pisah dengan /)</label>
              <input
                type="text"
                disabled={!canManageMenu}
                value={newProdVariants}
                onChange={(e) => setNewProdVariants(e.target.value)}
                placeholder="Gayo / Kintamani"
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm disabled:opacity-50"
              />
            </div>
            <div>
              <label className="block text-xs text-stone-400 mb-1">HPP (Opsional)</label>
              <input
                type="number"
                disabled={!canManageMenu}
                value={newProdHpp}
                onChange={(e) => setNewProdHpp(e.target.value)}
                placeholder="0 (isi nanti)"
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm disabled:opacity-50"
              />
            </div>
            <button
              type="submit"
              disabled={!canManageMenu}
              style={{ backgroundColor: activeAccent, color: accentTextColor }}
              className="w-full py-2.5 rounded-xl disabled:opacity-40 font-semibold text-sm cursor-pointer"
            >
              Simpan Menu Baru
            </button>
          </form>

          <div
            style={{ backgroundColor: activeCard }}
            className="lg:col-span-2 border border-stone-800 rounded-2xl p-5"
          >
            <h2 className="font-bold text-lg mb-4">Daftar Menu & Opsi Varian</h2>
            <div className="space-y-3">
              {products.map((prod) => (
                <div
                  key={prod.id}
                  className="bg-black/40 border border-stone-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <input
                        type="text"
                        disabled={!canManageMenu}
                        defaultValue={prod.name}
                        onBlur={(e) => handleUpdateName(prod, e.target.value)}
                        className="px-2.5 py-1 rounded-lg bg-black/50 border border-stone-800 text-sm font-semibold text-stone-100 w-52 focus:outline-none disabled:opacity-50"
                      />
                      <span className="text-[11px] px-2 py-0.5 rounded bg-black/50 text-stone-400 border border-stone-800">
                        {prod.category}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-stone-400">Harga:</span>
                        <input
                          type="number"
                          disabled={!canManageMenu}
                          defaultValue={prod.selling_price || 0}
                          onBlur={(e) => handleUpdateSellingPrice(prod, e.target.value)}
                          style={{ color: activeAccent }}
                          className="px-2.5 py-1 rounded-lg bg-black/50 border border-stone-800 text-xs font-semibold w-28 text-right disabled:opacity-50"
                        />
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-stone-400">HPP:</span>
                        <input
                          type="number"
                          disabled={!canManageMenu}
                          defaultValue={prod.hpp || 0}
                          onBlur={(e) => handleUpdateHpp(prod, e.target.value)}
                          className="px-2.5 py-1 rounded-lg bg-black/50 border border-stone-800 text-xs text-stone-200 w-24 text-right disabled:opacity-50"
                        />
                      </div>

                      <div className="flex items-center gap-1.5 flex-1 min-w-[180px]">
                        <span className="text-xs text-stone-400">Varian:</span>
                        <input
                          type="text"
                          disabled={!canManageMenu}
                          defaultValue={prod.variant_info || ''}
                          placeholder="Gayo / Kintamani"
                          onBlur={(e) => {
                            if (e.target.value !== (prod.variant_info || '')) {
                              handleUpdateVariantInfo(prod, e.target.value)
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-black/50 border border-stone-800 text-xs text-stone-200 flex-1 disabled:opacity-50"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canManageMenu}
                    onClick={() => handleToggleProductAvailable(prod)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40 ${
                      prod.is_available
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                        : 'bg-stone-800 text-stone-400 border border-stone-700'
                    }`}
                  >
                    {prod.is_available ? 'Tersedia' : 'Nonaktif'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PENCATATAN PEMBELIAN */}
      {activeTab === 'purchases' && (
        <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 print:hidden">
          <form
            onSubmit={handleAddPurchase}
            style={{ backgroundColor: activeCard }}
            className="border border-stone-800 rounded-2xl p-5 space-y-4 h-fit"
          >
            <h2 className="font-bold text-lg">Catat Pembelian / Belanja</h2>
            <div>
              <label className="block text-xs text-stone-400 mb-1">Nama Barang / Bahan</label>
              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="Contoh: Susu UHT Full Cream"
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-stone-400 mb-1">Kategori</label>
                <select
                  value={purchaseCategory}
                  onChange={(e) => setPurchaseCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm"
                >
                  <option value="Bahan Baku">Bahan Baku</option>
                  <option value="Kemasan">Kemasan</option>
                  <option value="Operasional">Operasional</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-stone-400 mb-1">Total Biaya (Rp)</label>
                <input
                  type="number"
                  required
                  value={totalCostInput}
                  onChange={(e) => setTotalCostInput(e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-stone-400 mb-1">Jumlah</label>
                <input
                  type="number"
                  step="0.1"
                  value={qtyInput}
                  onChange={(e) => setQtyInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-400 mb-1">Satuan</label>
                <input
                  type="text"
                  value={unitInput}
                  onChange={(e) => setUnitInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-stone-400 mb-1">Toko / Supplier (Opsional)</label>
              <input
                type="text"
                value={supplierInput}
                onChange={(e) => setSupplierInput(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm"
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
            className="lg:col-span-2 border border-stone-800 rounded-2xl p-5"
          >
            <h2 className="font-bold text-lg mb-4">Riwayat Pembelian Terbaru</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-800 text-stone-400 text-xs">
                  <tr>
                    <th className="py-2">Tanggal</th>
                    <th className="py-2">Item</th>
                    <th className="py-2">Kategori</th>
                    <th className="py-2">Qty</th>
                    <th className="py-2 text-right">Biaya</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/70">
                  {purchases.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 text-stone-400">{p.purchase_date}</td>
                      <td className="py-2.5 font-medium">{p.item_name}</td>
                      <td className="py-2.5 text-stone-300">{p.category}</td>
                      <td className="py-2.5 text-stone-300">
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

      {/* TAB 5: LAPORAN */}
      {activeTab === 'report' && (
        <div className="p-6 space-y-6 print:hidden">
          {/* Panel Filter Periode Laporan */}
          <div
            style={{ backgroundColor: activeCard }}
            className="border border-stone-800 rounded-2xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-base">Filter Periode Laporan</h2>
                <p className="text-xs text-stone-400">
                  Menampilkan data: <span style={{ color: activeAccent }} className="font-semibold">{reportRangeLabel}</span>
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
                        : 'bg-black/40 text-stone-300 border border-stone-700 hover:border-stone-600'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {reportPreset === 'custom' && (
              <div className="flex flex-wrap items-end gap-3 pt-2 border-t border-stone-800">
                <div>
                  <label className="block text-xs text-stone-400 mb-1">Dari Tanggal</label>
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-xs text-stone-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-stone-400 mb-1">Sampai Tanggal</label>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-xs text-stone-100"
                  />
                </div>
                {(customStartDate || customEndDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomStartDate('')
                      setCustomEndDate('')
                    }}
                    className="px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-xs text-stone-300 cursor-pointer"
                  >
                    Reset Tanggal
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div style={{ backgroundColor: activeCard }} className="border border-stone-800 rounded-2xl p-5">
              <p className="text-xs text-stone-400">Total Penjualan ({reportRangeLabel})</p>
              <p style={{ color: activeAccent }} className="text-2xl font-bold mt-1">
                {formatRupiah(totalSales)}
              </p>
            </div>
            <div style={{ backgroundColor: activeCard }} className="border border-stone-800 rounded-2xl p-5">
              <p className="text-xs text-stone-400">Estimasi HPP Terjual</p>
              <p className="text-2xl font-bold text-stone-100 mt-1">{formatRupiah(totalOrdersHpp)}</p>
            </div>
            <div style={{ backgroundColor: activeCard }} className="border border-stone-800 rounded-2xl p-5">
              <p className="text-xs text-stone-400">Total Pembelian / Belanja</p>
              <p className="text-2xl font-bold text-rose-400 mt-1">{formatRupiah(totalPurchases)}</p>
            </div>
          </div>

          <div style={{ backgroundColor: activeCard }} className="border border-stone-800 rounded-2xl p-5">
            <h2 className="font-bold text-lg mb-4">
              Riwayat Transaksi Penjualan ({filteredOrders.length} transaksi)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-800 text-stone-400 text-xs">
                  <tr>
                    <th className="py-2">No. Order</th>
                    <th className="py-2">Tanggal</th>
                    <th className="py-2">Kasir</th>
                    <th className="py-2">Event</th>
                    <th className="py-2">Metode</th>
                    <th className="py-2 text-right">Total</th>
                    <th className="py-2 text-right">Struk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/70">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-xs text-stone-500">
                        Tidak ada transaksi pada periode yang dipilih.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="py-2.5 font-mono text-xs">{o.order_number}</td>
                        <td className="py-2.5 text-xs text-stone-400">{formatDateTime(o.created_at)}</td>
                        <td className="py-2.5">{o.cashier_name || '-'}</td>
                        <td className="py-2.5 text-xs text-stone-300">{o.event_name || '-'}</td>
                        <td className="py-2.5 uppercase text-xs text-stone-400">{o.payment_method}</td>
                        <td className="py-2.5 text-right font-semibold text-emerald-400">
                          {formatRupiah(o.total_amount)}
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            disabled={loadingReceiptId === o.id}
                            onClick={() => handleOpenReceiptFromOrder(o)}
                            className="px-2.5 py-1 rounded-lg text-xs font-medium bg-black/40 hover:bg-black/60 text-stone-200 border border-stone-700 cursor-pointer"
                          >
                            {loadingReceiptId === o.id ? 'Memuat...' : 'Lihat Struk'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: CUSTOM TAMPILAN, WARNA, LOGO & BENTUK STRUK */}
      {activeTab === 'theme' && (
        <div className="p-6 max-w-3xl mx-auto w-full print:hidden">
          <form
            onSubmit={handleSaveThemeSettings}
            style={{ backgroundColor: activeCard }}
            className="border border-stone-800 rounded-2xl p-6 space-y-6"
          >
            <div>
              <h2 className="font-bold text-lg">Kustomisasi Brand, Logo, Warna UI & Struk</h2>
              <p className="text-xs text-stone-400 mt-1">
                Atur identitas café, palet warna aplikasi, serta ukuran dan teks cetakan struk kasir.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-stone-400 mb-1">Nama Café / Brand</label>
                <input
                  type="text"
                  value={cafeNameInput}
                  onChange={(e) => setCafeNameInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs text-stone-400 mb-1">Upload Logo (PNG/JPG) atau Tempel URL</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoFileUpload}
                  className="w-full text-xs text-stone-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-stone-800 file:text-stone-200 cursor-pointer"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-stone-400 mb-1">URL / Data Logo</label>
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  value={logoUrlInput}
                  onChange={(e) => setLogoUrlInput(e.target.value)}
                  placeholder="https://... atau hasil upload gambar di atas"
                  className="flex-1 px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-xs"
                />
                {logoUrlInput && (
                  <button
                    type="button"
                    onClick={() => setLogoUrlInput('')}
                    className="px-3 py-2 rounded-lg bg-stone-800 text-xs text-rose-300 cursor-pointer"
                  >
                    Hapus Logo
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs text-stone-400 mb-2">Preset Tema Cepat</label>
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
                        ? 'border-white bg-black/50'
                        : 'border-stone-800 bg-black/30 hover:border-stone-700'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-2">
                      <span style={{ backgroundColor: preset.bg }} className="w-4 h-4 rounded-full border border-stone-600" />
                      <span style={{ backgroundColor: preset.card }} className="w-4 h-4 rounded-full border border-stone-600" />
                      <span style={{ backgroundColor: preset.accent }} className="w-4 h-4 rounded-full border border-stone-600" />
                    </div>
                    <p className="text-xs font-medium">{preset.label}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-stone-400 mb-1">Warna Aksen / Tombol</label>
                <div className="flex items-center gap-2 bg-black/40 border border-stone-700 rounded-lg p-1.5">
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
                <label className="block text-xs text-stone-400 mb-1">Warna Background Utama</label>
                <div className="flex items-center gap-2 bg-black/40 border border-stone-700 rounded-lg p-1.5">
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
                <label className="block text-xs text-stone-400 mb-1">Warna Kartu / Panel</label>
                <div className="flex items-center gap-2 bg-black/40 border border-stone-700 rounded-lg p-1.5">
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
            <div className="pt-5 border-t border-stone-800 space-y-4">
              <h3 className="font-bold text-base">Pengaturan Bentuk & Isi Struk</h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-stone-400 mb-1.5">Ukuran Kertas Struk</label>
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
                            : 'bg-black/40 text-stone-300 border border-stone-700'
                        }`}
                      >
                        Thermal {w}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-end">
                  <label className="flex items-center gap-2.5 bg-black/40 border border-stone-700 rounded-lg px-3.5 py-2.5 w-full cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showLogoOnReceiptInput}
                      onChange={(e) => setShowLogoOnReceiptInput(e.target.checked)}
                      className="w-4 h-4 cursor-pointer"
                    />
                    <span className="text-xs text-stone-200">Tampilkan Logo di Kepala Struk</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs text-stone-400 mb-1">Alamat / Lokasi / Info Kontak di Struk</label>
                <input
                  type="text"
                  value={receiptAddressInput}
                  onChange={(e) => setReceiptAddressInput(e.target.value)}
                  placeholder="Contoh: Jl. Jenderal Sudirman, Metro • IG: @niskara.id"
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs text-stone-400 mb-1">Pesan Penutup / Footer Struk</label>
                <textarea
                  rows={2}
                  value={receiptFooterInput}
                  onChange={(e) => setReceiptFooterInput(e.target.value)}
                  placeholder="Terima kasih atas kunjungan Anda!"
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-stone-700 text-sm"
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