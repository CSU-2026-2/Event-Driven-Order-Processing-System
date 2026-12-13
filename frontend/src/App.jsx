import { useCallback, useEffect, useMemo, useState } from 'react'

const API = ''

const money = (value) => {
  const number = Number(value ?? 0)
  return Number.isFinite(number)
    ? new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'USD' }).format(number)
    : '—'
}

const dateTime = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? String(value)
    : new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

const statusLabels = {
  PENDING: 'Ожидает обработки',
  CREATED: 'Создан',
  PAYMENT_PROCESSING: 'Обработка платежа',
  PAYMENT_CONFIRMED: 'Платёж подтверждён',
  PAYMENT_SUCCEEDED: 'Платёж выполнен',
  INVENTORY_RESERVED: 'Товар зарезервирован',
  CONFIRMED: 'Подтверждён',
  FAILED: 'Ошибка',
  CANCELLED: 'Отменён',
  SUCCEEDED: 'Успешно',
  SUCCESS: 'Успешно',
  PROCESSING: 'В обработке',
  DECLINED: 'Отклонён',
  UNKNOWN: 'Неизвестный статус'
}

const statusClass = (status) => String(status || 'UNKNOWN').toLowerCase().replaceAll('_', '-')
const readable = (status) => statusLabels[String(status || 'UNKNOWN').toUpperCase()] || String(status || 'UNKNOWN').replaceAll('_', ' ')

const errorLabels = {
  'Failed to fetch': 'Не удалось связаться с сервером. Проверьте, запущен ли API Gateway.',
  'Could not load orders': 'Не удалось загрузить заказы.',
  'Could not create order': 'Не удалось создать заказ.',
  'Could not load inventory item': 'Не удалось загрузить данные о товаре.',
  'Could not load payment': 'Не удалось загрузить информацию о платеже.',
  'Login failed': 'Не удалось войти в систему.',
  'The authentication response did not contain a token': 'Сервер не вернул токен авторизации.',
  'Request failed (400)': 'Некорректный запрос. Проверьте введённые данные.',
  'Request failed (401)': 'Сессия истекла или токен недействителен. Войдите снова.',
  'Request failed (403)': 'Недостаточно прав для выполнения операции.',
  'Request failed (404)': 'Запрашиваемая запись не найдена.',
  'Request failed (500)': 'Внутренняя ошибка сервера.'
}

const localizeError = (message) => errorLabels[message] || message || 'Произошла непредвиденная ошибка.'

async function request(path, { token, ...options } = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(`${API}${path}`, { ...options, headers })
  const raw = await response.text()
  let data = null
  try { data = raw ? JSON.parse(raw) : null } catch { data = raw }

  if (!response.ok) {
    const message = typeof data === 'string'
      ? data
      : data?.message || data?.error || `Request failed (${response.status})`
    const error = new Error(localizeError(message))
    error.status = response.status
    throw error
  }
  return data
}

function Status({ value }) {
  return <span className={`status status-${statusClass(value)}`}><i />{readable(value)}</span>
}

function Metric({ label, value, note, icon }) {
  return (
    <article className="metric-card">
      <div className="metric-top"><span>{label}</span><span className="metric-icon">{icon}</span></div>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  )
}

function Empty({ title, description }) {
  return <div className="empty-state"><div className="empty-icon">⌕</div><strong>{title}</strong><p>{description}</p></div>
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('token') || '')
  const [username, setUsername] = useState(() => localStorage.getItem('username') || '')
  const [loginName, setLoginName] = useState('user123')
  const [activePage, setActivePage] = useState('dashboard')
  const [orders, setOrders] = useState([])
  const [loadingOrders, setLoadingOrders] = useState(false)
  const [pageError, setPageError] = useState('')
  const [notice, setNotice] = useState('')
  const [loginError, setLoginError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [productId, setProductId] = useState('PROD-001')
  const [productName, setProductName] = useState('Тестовый товар')
  const [quantity, setQuantity] = useState('1')
  const [price, setPrice] = useState('100.00')

  const [inventoryId, setInventoryId] = useState('PROD-001')
  const [inventory, setInventory] = useState(null)
  const [inventoryLoading, setInventoryLoading] = useState(false)
  const [inventoryError, setInventoryError] = useState('')

  const [paymentOrderId, setPaymentOrderId] = useState('')
  const [payment, setPayment] = useState(null)
  const [paymentLoading, setPaymentLoading] = useState(false)
  const [paymentError, setPaymentError] = useState('')

  const loadOrders = useCallback(async () => {
    if (!token) return
    setLoadingOrders(true)
    setPageError('')
    try {
      const result = await request('/api/orders/user', { token })
      setOrders(Array.isArray(result) ? result : [])
    } catch (error) {
      if (error.status === 401) {
        localStorage.removeItem('token')
        localStorage.removeItem('username')
        setToken('')
        setUsername('')
      } else {
        setPageError(localizeError(error.message) || 'Не удалось загрузить заказы.')
      }
    } finally {
      setLoadingOrders(false)
    }
  }, [token])

  useEffect(() => {
    if (token) loadOrders()
  }, [token, loadOrders])

  const login = async (event) => {
    event.preventDefault()
    const name = loginName.trim()
    if (!name) return
    setSubmitting(true)
    setLoginError('')
    try {
      const result = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: name, password: '' })
      })
      if (!result?.token) throw new Error('The authentication response did not contain a token')
      localStorage.setItem('token', result.token)
      localStorage.setItem('username', name)
      setUsername(name)
      setToken(result.token)
    } catch (error) {
      setLoginError(localizeError(error.message) || 'Не удалось войти в систему.')
    } finally {
      setSubmitting(false)
    }
  }

  const logout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('username')
    setToken('')
    setUsername('')
    setOrders([])
    setInventory(null)
    setPayment(null)
    setActivePage('dashboard')
  }

  const createOrder = async (event) => {
    event.preventDefault()
    const qty = Number(quantity)
    const unitPrice = Number(price)
    if (!productId.trim() || !productName.trim() || !Number.isInteger(qty) || qty <= 0 || !Number.isFinite(unitPrice) || unitPrice <= 0) {
      setNotice('Укажите ID и название товара, положительное целое количество и цену больше нуля.')
      return
    }
    setSubmitting(true)
    setNotice('')
    try {
      const created = await request('/api/orders', {
        token,
        method: 'POST',
        body: JSON.stringify({
          items: [{
            productId: productId.trim(),
            productName: productName.trim(),
            quantity: qty,
            price: unitPrice
          }]
        })
      })
      setNotice(`Заказ №${created?.id ?? ''} успешно создан.`)
      await loadOrders()
      setActivePage('orders')
    } catch (error) {
      setNotice(localizeError(error.message) || 'Не удалось создать заказ.')
    } finally {
      setSubmitting(false)
    }
  }

  const findInventory = async (event) => {
    event.preventDefault()
    if (!inventoryId.trim()) return
    setInventoryLoading(true)
    setInventoryError('')
    setInventory(null)
    try {
      const result = await request(`/api/inventory/${encodeURIComponent(inventoryId.trim())}`, { token })
      setInventory(result)
    } catch (error) {
      setInventoryError(localizeError(error.message) || 'Не удалось загрузить данные о товаре.')
    } finally {
      setInventoryLoading(false)
    }
  }

  const findPayment = async (event) => {
    event.preventDefault()
    if (!paymentOrderId.trim()) return
    setPaymentLoading(true)
    setPaymentError('')
    setPayment(null)
    try {
      const result = await request(`/api/payments/order/${encodeURIComponent(paymentOrderId.trim())}`, { token })
      setPayment(result)
    } catch (error) {
      setPaymentError(localizeError(error.message) || 'Не удалось загрузить информацию о платеже.')
    } finally {
      setPaymentLoading(false)
    }
  }

  const stats = useMemo(() => {
    const total = orders.length
    const confirmed = orders.filter((order) => order.status === 'CONFIRMED').length
    const failed = orders.filter((order) => ['FAILED', 'CANCELLED'].includes(order.status)).length
    const revenue = orders.reduce((sum, order) => sum + (Number(order.totalAmount) || 0), 0)
    return { total, confirmed, failed, revenue }
  }, [orders])

  if (!token) {
    return (
      <main className="login-screen">
        <section className="login-panel">
          <div className="brand-mark">OF</div>
          <p className="eyebrow">ПЛАТФОРМА ОБРАБОТКИ ЗАКАЗОВ</p>
          <h1>С возвращением!</h1>
          <p className="muted">Войдите, чтобы управлять заказами, складскими остатками и платежами.</p>
          <form onSubmit={login} className="login-form">
            <label htmlFor="username">Имя пользователя</label>
            <input id="username" value={loginName} onChange={(e) => setLoginName(e.target.value)} placeholder="Введите имя пользователя" autoComplete="username" />
            {loginError && <p className="form-error">{loginError}</p>}
            <button className="primary-button full-button" disabled={submitting}>{submitting ? 'Выполняется вход…' : 'Войти'} <span>→</span></button>
          </form>
          <p className="login-footnote">Демонстрационная авторизация · JWT</p>
        </section>
        <aside className="login-aside">
          <div className="aside-orb orb-one" /><div className="aside-orb orb-two" />
          <div className="aside-content">
            <span className="aside-label">ORDERFLOW / ЦЕНТР УПРАВЛЕНИЯ</span>
            <h2>Все заказы.<br />Под контролем.</h2>
            <p>Отслеживайте полный цикл обработки заказов: складские операции, платежи и взаимодействие микросервисов.</p>
            <div className="aside-pills"><span>Заказы</span><span>Склад</span><span>Платежи</span></div>
          </div>
          <span className="aside-version">ПЛАТФОРМА МИКРОСЕРВИСОВ · v1.0</span>
        </aside>
      </main>
    )
  }

  const nav = [
    { id: 'dashboard', label: 'Обзор', icon: '▦', group: 'WORKSPACE' },
    { id: 'orders', label: 'Заказы', icon: '¤', group: 'WORKSPACE' },
    { id: 'inventory', label: 'Склад', icon: '▧', group: 'OPERATIONS' },
    { id: 'payments', label: 'Платежи', icon: '◉', group: 'OPERATIONS' }
  ]

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand"><div className="brand-mark small">OF</div><div><strong>OrderFlow</strong><small>ЦЕНТР УПРАВЛЕНИЯ</small></div></div>
        <div className="nav-caption">РАБОЧАЯ ОБЛАСТЬ</div>
        {nav.filter((item) => item.group === 'WORKSPACE').map((item) => (
          <button key={item.id} className={`nav-item ${activePage === item.id ? 'active' : ''}`} onClick={() => { setActivePage(item.id); setNotice('') }}>
            <span className="nav-icon">{item.icon}</span>{item.label}{item.id === 'orders' && <span className="nav-count">{orders.length}</span>}
          </button>
        ))}
        <div className="nav-caption operations-caption">ОПЕРАЦИИ</div>
        {nav.filter((item) => item.group === 'OPERATIONS').map((item) => (
          <button key={item.id} className={`nav-item ${activePage === item.id ? 'active' : ''}`} onClick={() => { setActivePage(item.id); setNotice('') }}>
            <span className="nav-icon">{item.icon}</span>{item.label}
          </button>
        ))}
        <div className="sidebar-bottom">
          <div className="connection"><span className="online-dot" /><span>Подключение к API активно</span></div>
          <div className="user-card"><div className="avatar">{(username || 'U').slice(0, 1).toUpperCase()}</div><div className="user-meta"><strong>{username}</strong><small>Пользователь системы</small></div><button className="logout-button" onClick={logout} title="Выйти из системы" aria-label="Выйти из системы">↤</button></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Рабочая область</span><b>/</b><strong>{nav.find((item) => item.id === activePage)?.label}</strong></div>
          <div className="topbar-actions"><span className="environment"><i /> ЛОКАЛЬНАЯ СРЕДА</span><button className="refresh-button" onClick={loadOrders} disabled={loadingOrders}>↻ <span>Обновить</span></button></div>
        </header>

        <div className="page-content">
          {pageError && <div className="alert error-alert">{pageError}</div>}
          {notice && <div className="alert notice-alert">{notice}<button onClick={() => setNotice('')} aria-label="Закрыть">×</button></div>}

          {activePage === 'dashboard' && <>
            <div className="page-heading"><div><p className="eyebrow">СВОДКА</p><h1>Обзор</h1><p className="muted">Основные показатели обработки ваших заказов.</p></div><button className="primary-button" onClick={() => setActivePage('orders')}>К заказам <span>→</span></button></div>
            <div className="metrics-grid">
              <Metric label="Всего заказов" value={stats.total} note="Заказы вашей учётной записи" icon="¤" />
              <Metric label="Подтверждено" value={stats.confirmed} note="Успешно обработанные заказы" icon="✓" />
              <Metric label="Ошибки и отмены" value={stats.failed} note="Требуют внимания" icon="!" />
              <Metric label="Сумма заказов" value={money(stats.revenue)} note="Сумма всех полученных заказов" icon="$" />
            </div>
            <section className="content-card">
              <div className="card-heading"><div><h2>Последние заказы</h2><p>Недавняя активность по заказам</p></div><button className="text-button" onClick={() => setActivePage('orders')}>Все заказы <span>→</span></button></div>
              <OrdersTable orders={orders.slice(0, 5)} loading={loadingOrders} />
            </section>
            <div className="info-strip"><div className="info-symbol">i</div><div><strong>Событийная обработка</strong><p>Статус заказа обновляется микросервисами по мере обработки событий оплаты и резервирования товара.</p></div></div>
          </>}

          {activePage === 'orders' && <>
            <div className="page-heading"><div><p className="eyebrow">УПРАВЛЕНИЕ ЗАКАЗАМИ</p><h1>Заказы</h1><p className="muted">Создание и отслеживание заказов вашей учётной записи.</p></div><button className="secondary-button" onClick={loadOrders} disabled={loadingOrders}>↻ Обновить список</button></div>
            <section className="content-card create-card">
              <div className="card-heading"><div><h2>Создать заказ</h2><p>Добавьте товар, чтобы запустить обработку нового заказа.</p></div><span className="step-tag">НОВЫЙ ЗАКАЗ</span></div>
              <form className="order-form" onSubmit={createOrder}>
                <div className="field"><label htmlFor="product-id">ID товара</label><input id="product-id" value={productId} onChange={(e) => setProductId(e.target.value)} required /></div>
                <div className="field"><label htmlFor="product-name">Название товара</label><input id="product-name" value={productName} onChange={(e) => setProductName(e.target.value)} required /></div>
                <div className="field"><label htmlFor="quantity">Количество</label><input id="quantity" type="number" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} required /></div>
                <div className="field"><label htmlFor="price">Цена за единицу</label><input id="price" type="number" min="0.01" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required /></div>
                <button className="primary-button create-submit" disabled={submitting}>{submitting ? 'Создание…' : 'Создать заказ'} <span>→</span></button>
              </form>
            </section>
            <section className="content-card">
              <div className="card-heading"><div><h2>Все заказы</h2><p>Найдено заказов: {orders.length}</p></div></div>
              <OrdersTable orders={orders} loading={loadingOrders} />
            </section>
          </>}

          {activePage === 'inventory' && <>
            <div className="page-heading"><div><p className="eyebrow">УПРАВЛЕНИЕ ЗАПАСАМИ</p><h1>Склад</h1><p className="muted">Проверка доступного и зарезервированного количества товара по его ID.</p></div></div>
            <section className="content-card lookup-card">
              <div className="card-heading"><div><h2>Найти товар на складе</h2><p>Поиск доступен по идентификатору товара.</p></div></div>
              <form className="lookup-form" onSubmit={findInventory}><div className="field"><label htmlFor="inventory-id">ID товара</label><input id="inventory-id" value={inventoryId} onChange={(e) => setInventoryId(e.target.value)} placeholder="Например, PROD-001" required /></div><button className="primary-button" disabled={inventoryLoading}>{inventoryLoading ? 'Поиск…' : 'Найти'} <span>→</span></button></form>
              {inventoryError && <div className="alert error-alert">{inventoryError}</div>}
              {inventory && <div className="result-panel"><div className="result-heading"><div><span className="eyebrow">ЗАПИСЬ СКЛАДА</span><h2>{inventory.productName || inventory.productId}</h2><p className="muted">{inventory.productId}</p></div><span className="record-id">ID №{inventory.id ?? '—'}</span></div><div className="stock-grid"><div className="stock-value"><span>Доступное количество</span><strong>{inventory.availableQuantity ?? '—'}</strong></div><div className="stock-value"><span>Зарезервированное количество</span><strong>{inventory.reservedQuantity ?? '—'}</strong></div></div><div className="record-dates"><span>Создано: {dateTime(inventory.createdAt)}</span><span>Обновлено: {dateTime(inventory.updatedAt)}</span></div></div>}
              {!inventory && !inventoryError && !inventoryLoading && <Empty title="Товар не выбран" description="Введите ID товара, чтобы получить актуальную информацию о складских остатках." />}
            </section>
          </>}

          {activePage === 'payments' && <>
            <div className="page-heading"><div><p className="eyebrow">ПЛАТЁЖНЫЕ ОПЕРАЦИИ</p><h1>Платежи</h1><p className="muted">Получение информации о платеже по номеру заказа.</p></div></div>
            <section className="content-card lookup-card">
              <div className="card-heading"><div><h2>Найти платёж</h2><p>Поиск платежа выполняется по идентификатору заказа.</p></div></div>
              <form className="lookup-form" onSubmit={findPayment}><div className="field"><label htmlFor="payment-order-id">ID заказа</label><input id="payment-order-id" value={paymentOrderId} onChange={(e) => setPaymentOrderId(e.target.value)} placeholder="Введите ID заказа" required /></div><button className="primary-button" disabled={paymentLoading}>{paymentLoading ? 'Поиск…' : 'Найти'} <span>→</span></button></form>
              {paymentError && <div className="alert error-alert">{paymentError}</div>}
              {payment && <div className="result-panel"><div className="result-heading"><div><span className="eyebrow">ИНФОРМАЦИЯ О ПЛАТЕЖЕ</span><h2>Платёж №{payment.id ?? '—'}</h2><p className="muted">Заказ №{payment.orderId ?? '—'}</p></div><Status value={payment.status} /></div><div className="payment-amount"><span>Сумма платежа</span><strong>{money(payment.amount)}</strong></div><div className="detail-grid"><div><span>Пользователь</span><strong>{payment.userId || '—'}</strong></div><div><span>Способ оплаты</span><strong>{payment.paymentMethod || '—'}</strong></div><div><span>ID транзакции</span><strong>{payment.transactionId || '—'}</strong></div><div><span>Причина ошибки</span><strong>{payment.failureReason || '—'}</strong></div><div><span>Создано</span><strong>{dateTime(payment.createdAt)}</strong></div><div><span>Обновлено</span><strong>{dateTime(payment.updatedAt)}</strong></div></div></div>}
              {!payment && !paymentError && !paymentLoading && <Empty title="Платёж не выбран" description="Введите ID заказа, чтобы получить информацию о связанном платеже." />}
            </section>
          </>}
          <footer className="page-footer"><span>OrderFlow — центр управления</span><span>Подключение через API Gateway · авторизация JWT</span></footer>
        </div>
      </main>
    </div>
  )
}

function OrdersTable({ orders, loading }) {
  if (loading && !orders.length) return <div className="table-message">Загрузка заказов…</div>
  if (!orders.length) return <Empty title="Заказов пока нет" description="Заказы, созданные этой учётной записью, появятся здесь." />
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead><tr><th>ЗАКАЗ</th><th>ТОВАРЫ</th><th>СУММА</th><th>СТАТУС</th><th>ДАТА СОЗДАНИЯ</th></tr></thead>
        <tbody>{orders.map((order) => (
          <tr key={order.id}>
            <td><strong className="order-number">№{order.id}</strong><small>{order.userId || 'Текущий пользователь'}</small></td>
            <td><div className="item-list">{(Array.isArray(order.items) ? order.items : []).slice(0, 2).map((item, index) => <span key={item.id ?? `${item.productId}-${index}`}>{item.productName || item.productId} <b>×{item.quantity}</b></span>)}{(order.items || []).length > 2 && <small>Ещё {order.items.length - 2}</small>}</div></td>
            <td className="amount-cell">{money(order.totalAmount)}</td>
            <td><Status value={order.status} /></td>
            <td className="date-cell">{dateTime(order.createdAt)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}
