import { useCallback, useEffect, useMemo, useState } from 'react'
import nave from './assets/imperial-nave.jpg'
import guard from './assets/imperial-guard.jpg'
import parchment from './assets/parchment.jpg'
import './index.css'

const money = (v) => {
  const n = Number(v ?? 0)
  return Number.isFinite(n) ? new Intl.NumberFormat('ru-RU',{style:'currency',currency:'EUR',maximumFractionDigits:2}).format(n) : '—'
}
const dateTime = (v) => {
  if (!v) return '—'
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? String(v) : new Intl.DateTimeFormat('ru-RU',{dateStyle:'short',timeStyle:'short'}).format(d)
}
const statusText = {
  PENDING:'Ожидает', CREATED:'Создан', PROCESSING:'В обработке', PAYMENT_PROCESSING:'Платёж обрабатывается',
  PAYMENT_CONFIRMED:'Платёж подтверждён', PAYMENT_SUCCEEDED:'Оплачен', INVENTORY_RESERVED:'Зарезервирован',
  CONFIRMED:'Подтверждён', FAILED:'Ошибка', CANCELLED:'Отменён', SUCCEEDED:'Успешно',
  SUCCESS:'Успешно', REFUNDED:'Возвращён', DECLINED:'Отклонён'
}
const label = (v) => statusText[String(v || 'UNKNOWN').toUpperCase()] || String(v || 'Неизвестно').replaceAll('_',' ')
const statusKind = (v) => {
  const s=String(v||'').toUpperCase()
  if (['CONFIRMED','SUCCEEDED','SUCCESS','PAYMENT_SUCCEEDED','REFUNDED'].includes(s)) return 'good'
  if (['FAILED','CANCELLED','DECLINED'].includes(s)) return 'bad'
  return 'pending'
}
const localError = (e) => {
  const s=e?.message||''
  if (s==='Failed to fetch') return 'Нет соединения с API Gateway. Проверьте, запущены ли сервисы.'
  if (s.includes('(401)')) return 'Сессия истекла. Войдите в систему заново.'
  if (s.includes('(403)')) return 'Недостаточно прав для этой операции.'
  if (s.includes('(404)')) return 'Запись не найдена.'
  if (s.includes('(500)')) return 'Внутренняя ошибка сервера.'
  return s || 'Не удалось выполнить операцию.'
}
async function api(path,{token,...opts}={}) {
  const headers={'Content-Type':'application/json',...(opts.headers||{})}
  if(token) headers.Authorization=`Bearer ${token}`
  const r=await fetch(path,{...opts,headers})
  const raw=await r.text()
  let data=null
  try{data=raw?JSON.parse(raw):null}catch{data=raw}
  if(!r.ok){const e=new Error(typeof data==='string'?data:data?.message||data?.error||`Request failed (${r.status})`);e.status=r.status;throw e}
  return data
}
function Emblem({small=false}){return <span className={`emblem ${small?'emblem-small':''}`}>✠</span>}
function PanelTitle({icon='✠',title,sub,action}){return <div className="panel-title"><span className="panel-icon">{icon}</span><div className="panel-title-copy"><h2>{title}</h2>{sub&&<small>{sub}</small>}</div>{action&&<div className="panel-action">{action}</div>}</div>}
function SealStatus({value}){const kind=statusKind(value);return <span className={`seal-status ${kind}`}><i/>{label(value)}</span>}
function Metric({icon,title,value,trend,kind='gold',spark}){return <article className={`metric ${kind}`}><div className="metric-icon">{icon}</div><div className="metric-content"><span>{title}</span><strong>{value}</strong><small className={trend?.startsWith('▼')?'negative':'positive'}>{trend||'● оперативная сводка'}</small></div><div className="sparkline">{spark||'▁▂▁▄▃▅▄▆▅▇'}</div></article>}
function Empty({children='Записей пока нет'}){return <div className="empty">{children}</div>}
function OrderRows({orders,limit}) {
 const rows=limit?orders.slice(0,limit):orders
 if(!rows.length)return <Empty>Заказы не обнаружены. Новые записи появятся после создания заявки.</Empty>
 return <div className="table-scroll"><table className="gothic-table"><thead><tr><th>Заказ</th><th>Состав поставки</th><th>Сумма</th><th>Статус</th><th>Дата</th></tr></thead><tbody>{rows.map(o=><tr key={o.id}><td><b>#{o.id}</b><small>{o.userId||'Текущий пользователь'}</small></td><td>{(o.items||[]).map((it,i)=><div key={it.id??i}>{it.productName||it.productId} × {it.quantity}</div>)}</td><td className="money">{money(o.totalAmount)}</td><td><SealStatus value={o.status}/></td><td>{dateTime(o.createdAt)}</td></tr>)}</tbody></table></div>
}
function Login({onLogin}) {
 const [username,setUsername]=useState('user123'),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const submit=async e=>{e.preventDefault();setBusy(true);setError('');try{await onLogin(username)}catch(err){setError(localError(err))}finally{setBusy(false)}}
 return <div className="login-screen"><div className="login-visual" style={{backgroundImage:`linear-gradient(90deg,#090806cc,#09080655),url(${nave})`}}><div className="login-crest">✠</div><div className="login-visual-title">ORDERFLOW<small>IMPERIAL SUPPLY CONTROL</small></div><p>IN THE GRIM DARKNESS<br/>OF THE FAR FUTURE<br/>THERE IS ONLY ORDER</p></div><form className="login-box" onSubmit={submit}><Emblem/><div className="gold-kicker">ADEPTUS ADMINISTRATUM</div><h1>Доступ к системе</h1><p>Предъявите учётные данные для доступа к командному центру снабжения.</p><label>ИМЯ ПОЛЬЗОВАТЕЛЯ</label><input value={username} onChange={e=>setUsername(e.target.value)} autoComplete="username" required/>{error&&<div className="form-error">{error}</div>}<button className="imperial-button" disabled={busy}>{busy?'ПРОВЕРКА ДОПУСКА…':'ВОЙТИ В СИСТЕМУ'} <b>→</b></button><small className="login-note">ДЕМОНСТРАЦИОННЫЙ ДОСТУП · JWT</small></form></div>
}
export default function App(){
 const [token,setToken]=useState(()=>localStorage.getItem('token')||'')
 const [username,setUsername]=useState(()=>localStorage.getItem('username')||'')
 const [page,setPage]=useState('dashboard'),[orders,setOrders]=useState([]),[loading,setLoading]=useState(false)
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[mobile,setMobile]=useState(false)
 const [productId,setProductId]=useState('PROD-001'),[productName,setProductName]=useState('Тестовый товар'),[qty,setQty]=useState('1'),[price,setPrice]=useState('100')
 const [inventoryId,setInventoryId]=useState('PROD-001'),[inventory,setInventory]=useState(null),[inventoryError,setInventoryError]=useState('')
 const [orderId,setOrderId]=useState(''),[payment,setPayment]=useState(null),[paymentError,setPaymentError]=useState('')
 const [health,setHealth]=useState('UNKNOWN')
 const loadOrders=useCallback(async()=>{
  if(!token)return
  setLoading(true);setError('')
  try{const data=await api('/api/orders/user',{token});setOrders(Array.isArray(data)?data:[]);setHealth('ONLINE')}
  catch(e){setError(localError(e));setHealth('ATTENTION');if(e.status===401){localStorage.removeItem('token');localStorage.removeItem('username');setToken('');setUsername('')}}
  finally{setLoading(false)}
 },[token])
 useEffect(()=>{if(token)loadOrders()},[token,loadOrders])
 const login=async name=>{const res=await api('/auth/login',{method:'POST',body:JSON.stringify({username:name.trim(),password:''})});if(!res?.token)throw new Error('Сервер не вернул JWT');localStorage.setItem('token',res.token);localStorage.setItem('username',name.trim());setUsername(name.trim());setToken(res.token)}
 const logout=()=>{localStorage.removeItem('token');localStorage.removeItem('username');setToken('');setUsername('');setOrders([]);setPage('dashboard')}
 const stats=useMemo(()=>({total:orders.length,success:orders.filter(o=>o.status==='CONFIRMED').length,failed:orders.filter(o=>['FAILED','CANCELLED'].includes(o.status)).length,active:orders.filter(o=>!['CONFIRMED','FAILED','CANCELLED'].includes(o.status)).length,revenue:orders.reduce((a,o)=>a+(Number(o.totalAmount)||0),0)}),[orders])
 const createOrder=async e=>{e.preventDefault();const n=Number(qty),p=Number(price);if(!productId.trim()||!productName.trim()||!Number.isInteger(n)||n<1||!Number.isFinite(p)||p<=0){setNotice('Проверьте ID, название, количество и цену.');return}setBusy(true);setNotice('');try{const d=await api('/api/orders',{token,method:'POST',body:JSON.stringify({items:[{productId:productId.trim(),productName:productName.trim(),quantity:n,price:p}]})});setNotice(`Заявка №${d?.id??''} передана в обработку.`);await loadOrders();setPage('orders')}catch(e){setNotice(localError(e))}finally{setBusy(false)}}
 const searchInventory=async e=>{e.preventDefault();setInventory(null);setInventoryError('');try{setInventory(await api(`/api/inventory/${encodeURIComponent(inventoryId.trim())}`,{token}))}catch(e){setInventoryError(localError(e))}}
 const searchPayment=async e=>{e.preventDefault();setPayment(null);setPaymentError('');try{setPayment(await api(`/api/payments/order/${encodeURIComponent(orderId.trim())}`,{token}))}catch(e){setPaymentError(localError(e))}}
 const nav=[['dashboard','♜','Dashboard'],['orders','▤','Orders'],['payments','▣','Payments'],['inventory','▦','Inventory'],['compensation','⟳','Compensation'],['system','⚙','System']]
 const recent=useMemo(()=>orders.slice().sort((a,b)=>new Date(b.createdAt||0)-new Date(a.createdAt||0)),[orders])
 const open=(p)=>{setPage(p);setMobile(false);setNotice('')}
 if(!token)return <Login onLogin={login}/>
 return <div className="war-shell">
  <aside className={`war-sidebar ${mobile?'show':''}`}>
   <div className="brand-block"><div className="brand-eagle">✠</div><div className="brand-name">ORDERFLOW</div><div className="brand-sub">IMPERIAL SUPPLY CONTROL</div></div>
   <nav className="war-nav">{nav.map(([id,ico,name])=><button key={id} onClick={()=>open(id)} className={page===id?'selected':''}><span>{ico}</span>{name}</button>)}</nav>
   <div className="sidebar-guard" style={{backgroundImage:`linear-gradient(0deg,#080705 0%,transparent 35%),url(${guard})`}}/>
   <div className="sidebar-motto">THE EMPEROR<br/>PROVIDES</div>
  </aside>
  {mobile&&<button className="mobile-shade" onClick={()=>setMobile(false)} aria-label="Закрыть меню"/>}
  <main className="war-main">
   <header className="war-topbar" style={{backgroundImage:`linear-gradient(90deg,#090806ee,#09080666),url(${nave})`}}><button className="hamburger" onClick={()=>setMobile(true)}>☰</button><div className="top-spacer"/><div className="online-indicator"><i className={health==='ONLINE'?'':'warn'}/>{health==='ONLINE'?'System Online':health==='ATTENTION'?'System Attention':'System Ready'}</div><div className="top-date">◷ {new Date().toLocaleString('ru-RU',{dateStyle:'medium',timeStyle:'short'})}</div><button className="user-menu" onClick={logout}><span>✠</span><b>{username}<small>Administrator</small></b><i>⌄</i></button></header>
   <div className="war-content">
    {error&&<div className="war-alert"><b>⚠ SYSTEM ALERT</b><span>{error}</span><button onClick={()=>setError('')}>×</button></div>}
    {notice&&<div className="war-notice">{notice}<button onClick={()=>setNotice('')}>×</button></div>}
    {page==='dashboard'&&<>
     <div className="metrics-row">
      <Metric icon="▤" title="Total Orders" value={stats.total.toLocaleString('ru-RU')} trend="● зарегистрировано" kind="gold"/>
      <Metric icon="☠" title="Success Rate" value={`${stats.total?((stats.success/stats.total)*100).toFixed(1):'0.0'}%`} trend={`${stats.success} подтверждено`} kind="green" spark="▁▂▃▃▄▅▆▅▇"/>
      <Metric icon="◈" title="Total Revenue" value={money(stats.revenue)} trend="сумма заказов" kind="gold" spark="▁▂▂▄▃▅▆▇▇"/>
      <Metric icon="▧" title="Active Orders" value={stats.active} trend={`${stats.failed} требуют внимания`} kind="red" spark="▂▃▂▄▃▅▄▆▃"/>
     </div>
     <div className="dashboard-layout">
      <div className="main-column">
       <section className="war-panel flow-panel"><PanelTitle icon="✠" title="Order Flow" sub="Логистический контур обработки заказов"/><div className="flow-content"><div className="flow-legend"><span><i className="dot gold"/>Orders</span><span><i className="dot red"/>Payments</span><span><i className="dot green"/>Completed</span></div><div className="flow-map"><div className="map-world">✧</div><svg viewBox="0 0 650 260" preserveAspectRatio="none"><path d="M25 170 Q140 5 255 130 T620 100"/><path className="red-path" d="M25 170 Q140 250 255 130 T620 100"/><path className="green-path" d="M25 170 Q300 210 620 100"/></svg>{Array.from({length:18},(_,i)=><i key={i} className="map-star" style={{left:`${7+(i*37)%86}%`,top:`${14+(i*53)%72}%`}}/>)}</div></div></section>
       <div className="bottom-panels">
        <section className="war-panel inventory-panel"><PanelTitle icon="▦" title="Munitorum Inventory" sub="Складские резервы"/><div className="mini-table"><div><b>Product</b><b>In Stock</b><b>Reserved</b><b>Available</b></div><p>Для просмотра остатков откройте Inventory.</p><button onClick={()=>open('inventory')}>ОТКРЫТЬ СКЛАД →</button></div></section>
        <section className="war-panel treasury-panel"><PanelTitle icon="▣" title="Treasury" sub="Сводка казначейства"/><div className="treasury-amount">{money(stats.revenue)}</div><div className="treasury-trend">▲ {stats.total?((stats.success/stats.total)*100).toFixed(1):'0.0'}% подтверждено</div><button className="red-button" onClick={()=>open('payments')}>View Details →</button></section>
       </div>
      </div>
      <div className="right-column">
       <section className="war-panel system-panel"><PanelTitle icon="⚙" title="System Status"/><div className={`system-state ${health==='ATTENTION'?'attention':''}`}><b>{health==='ATTENTION'?'⚠':'✓'}</b><strong>{health==='ATTENTION'?'Attention':'Operational'}</strong></div><p>{health==='ATTENTION'?'Проверьте доступность API Gateway и сервисов.':'Сервисы доступны, авторизация активна.'}</p></section>
       <section className="war-panel critical-panel"><PanelTitle icon="⚠" title="Critical Alerts"/>{stats.failed?<p>{stats.failed} заказ(ов) завершились ошибкой или отменой.</p>:<p>Критических сигналов по загруженным заказам нет.</p>}<button onClick={()=>open('compensation')}>ПРОВЕРИТЬ КОМПЕНСАЦИИ →</button></section>
       <section className="war-panel activity-panel"><PanelTitle icon="▣" title="Recent Activity"/>{recent.length?<div className="activity-list">{recent.slice(0,5).map((o,i)=><div key={o.id}><i className={statusKind(o.status)}>{statusKind(o.status)==='good'?'✓':statusKind(o.status)==='bad'?'⚠':'•'}</i><span>Заказ #{o.id} — {label(o.status)}</span><time>{dateTime(o.createdAt)}</time></div>)}</div>:<Empty>Нет зарегистрированных событий</Empty>}<button className="view-all" onClick={()=>open('orders')}>View all →</button></section>
       <div className="parchment-quote" style={{backgroundImage:`linear-gradient(#c7a779bb,#c7a779bb),url(${parchment})`}}><div>✠</div><b>IN THE GRIM DARKNESS<br/>OF THE FAR FUTURE<br/>THERE IS ONLY ORDER</b></div>
      </div>
     </div>
    </>}
    {page==='orders'&&<><PageHeading title="Orders" subtitle="Реестр заказов и новые заявки"/><section className="war-panel form-panel"><PanelTitle icon="▤" title="New Supply Order" sub="Создание заказа"/><form className="war-form" onSubmit={createOrder}><label>PRODUCT ID<input value={productId} onChange={e=>setProductId(e.target.value)} required/></label><label>PRODUCT NAME<input value={productName} onChange={e=>setProductName(e.target.value)} required/></label><label>QUANTITY<input type="number" min="1" value={qty} onChange={e=>setQty(e.target.value)} required/></label><label>UNIT PRICE<input type="number" min=".01" step=".01" value={price} onChange={e=>setPrice(e.target.value)} required/></label><button className="imperial-button" disabled={busy}>CREATE ORDER →</button></form></section><section className="war-panel"><PanelTitle icon="▤" title="Order Registry" sub={`${orders.length} записей`} action={<button className="small-gold-button" onClick={loadOrders}>↻ Refresh</button>}/><OrderRows orders={orders}/></section></>}
    {page==='payments'&&<><PageHeading title="Payments" subtitle="Платёжные операции и история компенсаций"/><section className="war-panel form-panel"><PanelTitle icon="▣" title="Payment Lookup" sub="Поиск платежа по ID заказа"/><form className="lookup-form" onSubmit={searchPayment}><label>ORDER ID<input value={orderId} onChange={e=>setOrderId(e.target.value)} placeholder="Например, 3" required/></label><button className="imperial-button">SEARCH PAYMENT →</button></form>{paymentError&&<div className="form-error">{paymentError}</div>}{payment&&<div className="record-card"><h3>Payment #{payment.id}</h3><SealStatus value={payment.status}/><div className="record-grid"><span>Order ID <b>{payment.orderId}</b></span><span>Amount <b>{money(payment.amount)}</b></span><span>Method <b>{payment.paymentMethod||'—'}</b></span><span>Transaction <b>{payment.transactionId||'—'}</b></span><span>Reason <b>{payment.failureReason||'—'}</b></span><span>Updated <b>{dateTime(payment.updatedAt)}</b></span></div></div>}</section></>}
    {page==='inventory'&&<><PageHeading title="Inventory" subtitle="Munitorum — контроль складских запасов"/><section className="war-panel form-panel"><PanelTitle icon="▦" title="Inventory Search" sub="Поиск складской записи по ID товара"/><form className="lookup-form" onSubmit={searchInventory}><label>PRODUCT ID<input value={inventoryId} onChange={e=>setInventoryId(e.target.value)} placeholder="PROD-001" required/></label><button className="imperial-button">SEARCH STOCK →</button></form>{inventoryError&&<div className="form-error">{inventoryError}</div>}{inventory&&<div className="stock-record"><h3>{inventory.productName||inventory.productId}</h3><div className="stock-numbers"><span>IN STOCK <b>{Number(inventory.availableQuantity||0)+Number(inventory.reservedQuantity||0)}</b></span><span>RESERVED <b>{inventory.reservedQuantity??'—'}</b></span><span>AVAILABLE <b>{inventory.availableQuantity??'—'}</b></span></div></div>}</section></>}
    {page==='compensation'&&<><PageHeading title="Compensation" subtitle="Saga compensation — контроль возврата платежей"/><section className="war-panel"><PanelTitle icon="⟳" title="Failed Orders & Refunds" sub="Заказы, требующие компенсации"/><OrderRows orders={orders.filter(o=>['FAILED','CANCELLED'].includes(o.status))}/></section><section className="war-panel compensation-note"><b>COMPENSATION FLOW</b><p>При неуспешном резервировании товара заказ переводится в ошибочное состояние, а событие компенсации передаётся платёжному сервису через Kafka. Фактический статус возврата проверяется в разделе Payments.</p><button className="imperial-button" onClick={()=>open('payments')}>OPEN PAYMENT REGISTER →</button></section></>}
    {page==='system'&&<><PageHeading title="System" subtitle="Состояние контура OrderFlow"/><div className="system-grid"><section className="war-panel"><PanelTitle icon="⚙" title="API Gateway"/><div className="system-state"><b>{health==='ONLINE'?'✓':'!'}</b><strong>{health==='ONLINE'?'Operational':'Not verified'}</strong></div><p>Доступность подтверждается успешным запросом списка заказов.</p><button className="small-gold-button" onClick={loadOrders}>ПРОВЕРИТЬ СОЕДИНЕНИЕ</button></section><section className="war-panel"><PanelTitle icon="♜" title="Session"/><p>Пользователь: <b>{username}</b></p><p>Механизм авторизации: <b>JWT</b></p><button className="red-button" onClick={logout}>ЗАВЕРШИТЬ СЕАНС</button></section></div></>}
    <footer className="war-footer"><span>ORDERFLOW · IMPERIAL SUPPLY CONTROL</span><span>СЛУЖИТЬ. ПОСТАВЛЯТЬ. ИСПОЛНЯТЬ.</span></footer>
   </div>
  </main>
 </div>
}
function PageHeading({title,subtitle}){return <div className="page-heading"><div><div className="gold-kicker">ADEPTUS ADMINISTRATUM / OPERATIONS</div><h1>{title}</h1><p>{subtitle}</p></div></div>}
