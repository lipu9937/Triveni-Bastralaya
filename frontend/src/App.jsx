import React,{createContext,useContext,useEffect,useState} from 'react';
import {Routes,Route,Link,useNavigate,useParams,useSearchParams,Navigate} from 'react-router-dom';
const API=import.meta.env.VITE_API_URL||'/api';
const api=async(path,method='GET',body)=>{const t=localStorage.getItem('token');
 const r=await fetch(API+path,{method,headers:{'Content-Type':'application/json',...(t?{Authorization:'Bearer '+t}:{})},body:body?JSON.stringify(body):undefined});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.message||'Something went wrong');return d};
const Auth=createContext();const useAuth=()=>useContext(Auth);
const inr=n=>'₹'+Number(n).toLocaleString('en-IN');
const useLoad=(path,deps=[])=>{const [d,setD]=useState(null),[e,setE]=useState('');useEffect(()=>{setD(null);api(path).then(setD).catch(x=>setE(x.message))},[path,...deps]);return [d,e,setD]};

export default function App(){
 const [user,setUser]=useState(null),[ready,setReady]=useState(false),[open,setOpen]=useState(false),[splash,setSplash]=useState(!sessionStorage.getItem('splashed'));useReveal();
 useEffect(()=>{localStorage.getItem('token')?api('/auth/me').then(d=>setUser(d.user)).catch(()=>localStorage.removeItem('token')).finally(()=>setReady(true)):setReady(true)},[]);
 const login=d=>{localStorage.setItem('token',d.token);setUser(d.user)};const logout=()=>{localStorage.removeItem('token');setUser(null)};
 const sp=splash&&<Splash onDone={()=>{sessionStorage.setItem('splashed','1');setSplash(false)}}/>;
 if(!ready)return <>{sp}<p style={{padding:20}}>Loading…</p></>;
 return <Auth.Provider value={{user,login,logout}}>{sp}<div className="marquee"><div className="track">{[0,1].map(i=><span key={i}>🔥 Big Sale up to 40% OFF &nbsp;•&nbsp; 🚚 Free delivery above ₹999 &nbsp;•&nbsp; 💵 Cash on Delivery &nbsp;•&nbsp; ✨ New arrivals every week &nbsp;•&nbsp; </span>)}</div></div>
  <nav><Link to="/" className="logo">✨ Triveni Bastralaya</Link><button className="burger" onClick={()=>setOpen(!open)} aria-label="Menu">{open?'✕':'☰'}</button><div className={'links'+(open?' open':'')} onClick={()=>setOpen(false)}><Link to="/products">Shop</Link>
   {user&&<><Link to="/cart">Cart</Link><Link to="/orders">My Orders</Link></>}
   {user?.role==='admin'&&<Link to="/admin">Admin</Link>}
   {user?<a href="#" onClick={e=>{e.preventDefault();logout()}}>Logout ({user.name})</a>:<Link to="/login">Login</Link>}</div></nav>
  <main><Routes>
   <Route path="/" element={<Home/>}/><Route path="/products" element={<Products/>}/><Route path="/product/:id" element={<Product/>}/>
   <Route path="/login" element={<Login/>}/><Route path="/register" element={<Login reg/>}/>
   <Route path="/cart" element={<Guard><Cart/></Guard>}/><Route path="/checkout" element={<Guard><Checkout/></Guard>}/><Route path="/orders" element={<Guard><Orders/></Guard>}/>
   <Route path="/admin" element={<Guard admin><Admin/></Guard>}/><Route path="*" element={<p>Page not found</p>}/>
  </Routes></main><footer><b>Triveni Bastralaya</b><br/>Free delivery above ₹999 · Cash on Delivery · Easy returns<br/>© {new Date().getFullYear()} Triveni Bastralaya</footer></Auth.Provider>}
const Guard=({children,admin})=>{const {user}=useAuth();return !user?<Navigate to="/login"/>:admin&&user.role!=='admin'?<Navigate to="/"/>:children};

const Card=({p})=><Link to={'/product/'+p._id} className="card">{p.salePrice&&<span className="tag">-{Math.round(100-p.salePrice/p.price*100)}%</span>}<img src={p.images[0]} alt={p.name}/><div><b>{p.name}</b><br/><span className="price">{inr(p.salePrice||p.price)}</span>{p.salePrice&&<span className="old">{inr(p.price)}</span>}</div></Link>;
function Home(){const [f]=useLoad('/products?featured=1'),[c]=useLoad('/categories');
 return <><div className="hero"><h1>New season.<br/>New style. 🎉</h1><p>Up to 40% off on top picks. Free delivery above ₹999.</p><Link className="btn" to="/products">Shop now →</Link></div>
 <div className="feats"><div>🚚 Free delivery ₹999+</div><div>💵 Cash on Delivery</div><div>🔒 Secure payments</div><div>↩️ Easy cancellation</div></div>
 <h3>Shop by category</h3><div className="cats">{c?.map(x=><Link key={x._id} className="chip" to={'/products?category='+x.slug}>{x.name}</Link>)}</div>
 <h3>Featured</h3><div className="grid">{f?f.map(p=><Card key={p._id} p={p}/>):[0,1,2,3].map(i=><div key={i} className="card skel"/>)}</div></>}
function Products(){const [sp,setSp]=useSearchParams(),qs=sp.toString(),[list,err]=useLoad('/products?'+qs),[cats]=useLoad('/categories');
 const set=(k,v)=>{const n=new URLSearchParams(sp);v?n.set(k,v):n.delete(k);setSp(n)};
 return <><div className="row"><input placeholder="Search products…" defaultValue={sp.get('q')||''} onKeyDown={e=>e.key==='Enter'&&set('q',e.target.value)}/>
  <select value={sp.get('category')||''} onChange={e=>set('category',e.target.value)}><option value="">All categories</option>{cats?.map(c=><option key={c._id} value={c.slug}>{c.name}</option>)}</select>
  <select value={sp.get('sort')||''} onChange={e=>set('sort',e.target.value)}><option value="">Newest</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></div><br/>
  {err&&<p className="err">{err}</p>}{!list&&!err&&<div className="grid">{[0,1,2,3,4,5,6,7].map(i=><div key={i} className="card skel"/>)}</div>}{list&&!list.length&&<p>No products found.</p>}<div className="grid">{list?.map(p=><Card key={p._id} p={p}/>)}</div></>}
function Product(){const {id}=useParams(),[p,err]=useLoad('/products/'+id),{user}=useAuth(),nav=useNavigate(),[size,setSize]=useState(''),[color,setColor]=useState(''),[msg,setMsg]=useState('');
 if(err)return <p className="err">{err}</p>;if(!p)return <p>Loading…</p>;
 const sizes=[...new Set(p.variants.map(v=>v.size))],colors=[...new Set(p.variants.map(v=>v.color))],v=p.variants.find(v=>v.size===size&&v.color===color);
 const has=(s,c)=>p.variants.some(v=>v.size===(s||v.size)&&v.color===(c||v.color)&&v.stock>0);
 const add=async()=>{if(!user)return nav('/login');try{await api('/cart/items','POST',{productId:p._id,sku:v.sku,quantity:1});setMsg('Added to cart ✓')}catch(e){setMsg(e.message)}};
 return <div className="split"><img src={p.images[0]} alt={p.name} style={{width:'100%',borderRadius:20}}/><div>
  <h2>{p.name}</h2><p>{p.category?.name} · {p.brand}</p><h3>{inr(p.salePrice||p.price)}{p.salePrice&&<span className="old">{inr(p.price)}</span>}</h3><p>{p.description}</p>
  <b>Size</b><br/>{sizes.map(s=><span key={s} className={'chip'+(size===s?' on':'')+(has(s,color)?'':' off')} onClick={()=>setSize(s)}>{s}</span>)}<br/>
  <b>Color</b><br/>{colors.map(c=><span key={c} className={'chip'+(color===c?' on':'')+(has(size,c)?'':' off')} onClick={()=>setColor(c)}>{c}</span>)}
  <p>{v?(v.stock>0?<span className="ok">{v.stock<=5?`Only ${v.stock} left`:'In stock'}</span>:<span className="err">Out of stock</span>):'Select size and color'}</p>
  <button disabled={!v||v.stock<1} onClick={add}>🛒 Add to cart</button> <span className="pop" key={msg}>{msg}</span></div></div>}
function Login({reg}){const {login}=useAuth(),nav=useNavigate(),[f,setF]=useState({name:'',email:'',password:''}),[err,setErr]=useState('');
 const go=async e=>{e.preventDefault();try{login(await api(reg?'/auth/register':'/auth/login','POST',f));nav('/')}catch(x){setErr(x.message)}};
 return <form className="box" onSubmit={go} style={{maxWidth:380,margin:'auto'}}><h2>{reg?'Create account':'Login'}</h2>
  {reg&&<input required placeholder="Name" value={f.name} onChange={e=>setF({...f,name:e.target.value})}/>}
  <input required type="email" placeholder="Email" value={f.email} onChange={e=>setF({...f,email:e.target.value})}/>
  <input required type="password" placeholder="Password (min 6)" value={f.password} onChange={e=>setF({...f,password:e.target.value})}/>
  {err&&<p className="err">{err}</p>}<button>{reg?'Register':'Login'}</button><p>{reg?<Link to="/login">Have an account? Login</Link>:<Link to="/register">New here? Register</Link>}</p></form>}
function Cart(){const [items,err,setItems]=useLoad('/cart');
 const rm=async id=>setItems(await api('/cart/items/'+id,'DELETE'));if(!items)return <p>{err||'Loading…'}</p>;
 const sub=items.reduce((a,i)=>a+i.price*i.quantity,0);
 return <><h2>Your cart</h2>{!items.length?<p>Cart is empty. <Link to="/products">Browse products</Link></p>:<>
  {items.map(i=><div className="box row" key={i.id}><img src={i.image} width="70" style={{flex:'0 0 70px'}}/><div><b>{i.name}</b><br/>{i.size} / {i.color} × {i.quantity}</div><div>{inr(i.price*i.quantity)}</div><button className="danger" onClick={()=>rm(i.id)}>Remove</button></div>)}
  <div className="box"><b>Subtotal: {inr(sub)}</b><p>Shipping calculated at checkout (free above ₹999).</p><Link className="btn" to="/checkout">Checkout</Link></div></>}</>}
function Checkout(){const nav=useNavigate(),{user}=useAuth(),[a,setA]=useState({fullName:user.name,phone:'',street:'',landmark:'',city:'',state:'',postalCode:'',country:'India'}),[pm,setPm]=useState('COD'),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
 const f=(k,ph)=><input required={k!=='landmark'} placeholder={ph} value={a[k]} onChange={e=>setA({...a,[k]:e.target.value})}/>;
 const pay=async e=>{e.preventDefault();setErr('');setBusy(true);try{const d=await api('/orders','POST',{address:a,paymentMethod:pm});
  if(pm==='COD')return nav('/orders');
  await new Promise((ok,no)=>{if(window.Razorpay)return ok();const s=document.createElement('script');s.src='https://checkout.razorpay.com/v1/checkout.js';s.onload=ok;s.onerror=()=>no(new Error('Could not load Razorpay'));document.body.appendChild(s)});
  const rzp=new window.Razorpay({key:d.razorpay.keyId,amount:d.razorpay.amount,currency:'INR',name:'Triveni Bastralaya',order_id:d.razorpay.orderId,prefill:{name:a.fullName,email:user.email,contact:a.phone},
   handler:async r=>{try{await api('/payments/verify','POST',{orderId:d.order._id,...r});nav('/orders')}catch(x){setErr(x.message)}},
   modal:{ondismiss:()=>{api('/payments/fail','POST',{orderId:d.order._id});setErr('Payment cancelled. Your cart is still saved.');setBusy(false)}}});
  rzp.on('payment.failed',()=>{api('/payments/fail','POST',{orderId:d.order._id});setErr('Payment failed. Please try again.')});rzp.open()}
  catch(x){setErr(x.message);setBusy(false)}};
 return <form className="box" onSubmit={pay} style={{maxWidth:520,margin:'auto'}}><h2>Delivery address</h2>{f('fullName','Full name')}{f('phone','Mobile number')}{f('street','House no. & street')}{f('landmark','Landmark (optional)')}
  <div className="row">{f('city','City')}{f('state','State')}</div><div className="row">{f('postalCode','PIN code')}{f('country','Country')}</div>
  <h3>Payment</h3><label><input type="radio" style={{width:'auto'}} checked={pm==='COD'} onChange={()=>setPm('COD')}/> Cash on Delivery</label><br/>
  <label><input type="radio" style={{width:'auto'}} checked={pm==='ONLINE'} onChange={()=>setPm('ONLINE')}/> Pay online (Razorpay)</label>
  {err&&<p className="err">{err}</p>}<br/><button disabled={busy}>{busy?'Please wait…':'Place order'}</button></form>}
function Orders(){const [o,err,setO]=useLoad('/orders/my-orders');
 const cancel=async id=>{try{const u=await api(`/orders/${id}/cancel`,'POST');setO(o.map(x=>x._id===id?u:x))}catch(e){alert(e.message)}};
 if(!o)return <p>{err||'Loading…'}</p>;
 return <><h2>My orders</h2>{!o.length&&<p>No orders yet.</p>}{o.map(x=><div className="box" key={x._id}><div className="row"><b>#{x.orderNumber}</b><span>{new Date(x.createdAt).toLocaleDateString()}</span><span>{x.paymentMethod} · {x.paymentStatus}</span><span className={'badge s-'+x.orderStatus.replace(/\s/g,'')}>{x.orderStatus}</span><b>{inr(x.totalAmount)}</b></div>
  <p>{x.items.map(i=>`${i.name} (${i.size}/${i.color}) ×${i.quantity}`).join(', ')}</p>
  {['Order Placed','Order Confirmed','Processing'].includes(x.orderStatus)&&<button className="danger" onClick={()=>cancel(x._id)}>Cancel order</button>}</div>)}</>}

const STATUSES=['Order Placed','Order Confirmed','Processing','Packed','Shipped','Out for Delivery','Delivered','Cancelled'];
function Admin(){const [tab,setTab]=useState('dash');return <><div className="row" style={{marginBottom:14}}>{[['dash','Dashboard'],['products','Products'],['categories','Categories'],['orders','Orders'],['customers','Customers']].map(([k,l])=><button key={k} className={tab===k?'alt':''} onClick={()=>setTab(k)}>{l}</button>)}</div>
 {tab==='dash'&&<Dash/>}{tab==='products'&&<AProducts/>}{tab==='orders'&&<AOrders/>}{tab==='customers'&&<ACustomers/>}{tab==='categories'&&<ACategories/>}</>}
function Dash(){const [d,err]=useLoad('/admin/dashboard');if(!d)return <p>{err||'Loading…'}</p>;
 return <><div className="stats">{[['Revenue',<CountUp to={d.revenue} money/>],['Orders',<CountUp to={d.orders}/>],['Products',<CountUp to={d.products}/>],['Customers',<CountUp to={d.customers}/>]].map(([k,v])=><div className="box" key={k}>{k}<b>{v}</b></div>)}</div>
 <div className="box"><h3>Orders by status</h3>{d.byStatus.map(s=><span className="chip" key={s._id}>{s._id}: {s.n}</span>)}</div>
 <div className="box"><h3>Low stock (≤5)</h3>{d.lowStock.length?d.lowStock.map((x,i)=><div key={i}>{x.name} — {x.variants.size}/{x.variants.color}: <b>{x.variants.stock}</b></div>):'All good'}</div></>}
function AProducts(){const [ed,setEd]=useState(null),[k,setK]=useState(0),[list,err,setList]=useLoad('/admin/products',[k]),[cats]=useLoad('/categories');
 const [f,setF]=useState({name:'',category:'',price:'',salePrice:'',image:'',sizes:'S,M,L',colors:'Black,White',stock:10}),[m,setM]=useState('');
 const add=async e=>{e.preventDefault();const vs=f.sizes.split(',').flatMap(s=>f.colors.split(',').map(c=>({size:s.trim(),color:c.trim(),sku:`${f.name.slice(0,3)}-${s.trim()}-${c.trim()}-${Date.now()%10000}`.toUpperCase().replace(/\s/g,''),stock:+f.stock})));
  try{await api('/admin/products','POST',{name:f.name,category:f.category,price:+f.price,salePrice:f.salePrice?+f.salePrice:undefined,images:[f.image],variants:vs,brand:'Triveni Bastralaya',description:'New arrival'});setM('Product added ✓');setK(k+1);setF({...f,name:''})}catch(x){setM(x.message)}};
 const del=async id=>{if(confirm('Delete this product?')){await api('/admin/products/'+id,'DELETE');setList(list.filter(p=>p._id!==id))}};
 const toggle=async p=>{const u=await api('/admin/products/'+p._id,'PUT',{isActive:!p.isActive});setList(list.map(x=>x._id===p._id?{...x,isActive:u.isActive}:x))};
 const restock=async p=>{const n=prompt('Set stock for ALL variants of '+p.name,'10');if(n===null)return;await api('/admin/products/'+p._id,'PUT',{variants:p.variants.map(v=>({...v,stock:+n}))});setK(k+1)};
 return <>{ed&&<EditProduct p={ed} cats={cats} done={ch=>{setEd(null);ch&&setK(k+1)}}/>}<form className="box" onSubmit={add}><h3>Add product</h3><div className="row"><input required placeholder="Name" value={f.name} onChange={e=>setF({...f,name:e.target.value})}/>
  <select required value={f.category} onChange={e=>setF({...f,category:e.target.value})}><option value="">Category</option>{cats?.map(c=><option key={c._id} value={c._id}>{c.name}</option>)}</select></div>
  <div className="row"><input required type="number" placeholder="Price" value={f.price} onChange={e=>setF({...f,price:e.target.value})}/><input type="number" placeholder="Sale price" value={f.salePrice} onChange={e=>setF({...f,salePrice:e.target.value})}/><input required placeholder="Image URL" value={f.image} onChange={e=>setF({...f,image:e.target.value})}/></div>
  <div className="row"><input placeholder="Sizes (comma separated)" value={f.sizes} onChange={e=>setF({...f,sizes:e.target.value})}/><input placeholder="Colors (comma separated)" value={f.colors} onChange={e=>setF({...f,colors:e.target.value})}/><input type="number" placeholder="Stock per variant" value={f.stock} onChange={e=>setF({...f,stock:e.target.value})}/></div>
  <button>Add product</button> <span>{m}</span></form>
  {err&&<p className="err">{err}</p>}<table><thead><tr><th>Name</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr></thead><tbody>{list?.map(p=><tr key={p._id}><td>{p.name}</td><td>{inr(p.salePrice||p.price)}</td><td>{p.variants.reduce((a,v)=>a+v.stock,0)}</td><td>{p.isActive?'Active':'Hidden'}</td>
  <td><button className="alt" onClick={()=>setEd(p)}>✏️ Edit</button> <button onClick={()=>toggle(p)}>{p.isActive?'Hide':'Show'}</button> <button className="alt" onClick={()=>restock(p)}>Stock</button> <button className="danger" onClick={()=>del(p._id)}>Delete</button></td></tr>)}</tbody></table></>}
function AOrders(){const [o,err,setO]=useLoad('/admin/orders');if(!o)return <p>{err||'Loading…'}</p>;
 const set=async(id,status)=>{try{const u=await api(`/admin/orders/${id}/status`,'PUT',{status});setO(o.map(x=>x._id===id?{...x,...u}:x))}catch(e){alert(e.message)}};
 return <table><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead><tbody>{o.map(x=><tr key={x._id}><td>#{x.orderNumber}<br/><small>{x.shippingAddress?.city}</small></td><td>{x.user?.name}</td><td>{inr(x.totalAmount)}</td><td>{x.paymentMethod} · {x.paymentStatus}</td>
  <td><select value={x.orderStatus} onChange={e=>set(x._id,e.target.value)}>{STATUSES.map(s=><option key={s}>{s}</option>)}</select></td></tr>)}</tbody></table>}
function ACustomers(){const [c,err,setC]=useLoad('/admin/customers');if(!c)return <p>{err||'Loading…'}</p>;
 const tg=async u=>{const n=await api(`/admin/customers/${u._id}/status`,'PUT',{isActive:!u.isActive});setC(c.map(x=>x._id===u._id?n:x))};
 return <table><thead><tr><th>Name</th><th>Email</th><th>Joined</th><th>Status</th></tr></thead><tbody>{c.map(u=><tr key={u._id}><td>{u.name}</td><td>{u.email}</td><td>{new Date(u.createdAt).toLocaleDateString()}</td><td><button className={u.isActive?'':'alt'} onClick={()=>tg(u)}>{u.isActive?'Deactivate':'Activate'}</button></td></tr>)}</tbody></table>}

function EditProduct({p,cats,done}){
 const [f,setF]=useState({name:p.name,description:p.description||'',brand:p.brand||'',category:p.category?._id||p.category||'',price:p.price,salePrice:p.salePrice||'',image:p.images[0]||'',isFeatured:!!p.isFeatured,isActive:p.isActive,variants:p.variants.map(v=>({...v}))}),[err,setErr]=useState('');
 const set=(k,v)=>setF({...f,[k]:v}),sv=(i,k,v)=>setF({...f,variants:f.variants.map((x,j)=>j===i?{...x,[k]:v}:x)});
 const save=async e=>{e.preventDefault();setErr('');try{await api('/admin/products/'+p._id,'PUT',{name:f.name,description:f.description,brand:f.brand,category:f.category,price:+f.price,salePrice:f.salePrice===''?null:+f.salePrice,images:[f.image],isFeatured:f.isFeatured,isActive:f.isActive,variants:f.variants.map(v=>({...v,stock:+v.stock}))});done(true)}catch(x){setErr(x.message)}};
 return <div className="modal" onClick={e=>e.target===e.currentTarget&&done(false)}><form className="box" onSubmit={save}><h3>Edit product</h3>
  <div className="row"><input required placeholder="Name" value={f.name} onChange={e=>set('name',e.target.value)}/><input placeholder="Brand" value={f.brand} onChange={e=>set('brand',e.target.value)}/></div>
  <select required value={f.category} onChange={e=>set('category',e.target.value)}><option value="">Category</option>{cats?.map(c=><option key={c._id} value={c._id}>{c.name}</option>)}</select>
  <div className="row"><input required type="number" min="0" placeholder="Price" value={f.price} onChange={e=>set('price',e.target.value)}/><input type="number" min="0" placeholder="Sale price (blank = none)" value={f.salePrice} onChange={e=>set('salePrice',e.target.value)}/></div>
  <input required placeholder="Image URL" value={f.image} onChange={e=>set('image',e.target.value)}/><textarea rows="3" placeholder="Description" value={f.description} onChange={e=>set('description',e.target.value)}/>
  <div className="row"><label><input type="checkbox" style={{width:'auto'}} checked={f.isFeatured} onChange={e=>set('isFeatured',e.target.checked)}/> Featured</label><label><input type="checkbox" style={{width:'auto'}} checked={f.isActive} onChange={e=>set('isActive',e.target.checked)}/> Visible in store</label></div>
  <b>Variants & stock</b>{f.variants.map((v,i)=><div className="row" key={i}><input placeholder="Size" value={v.size} onChange={e=>sv(i,'size',e.target.value)}/><input placeholder="Color" value={v.color} onChange={e=>sv(i,'color',e.target.value)}/><input type="number" min="0" placeholder="Stock" value={v.stock} onChange={e=>sv(i,'stock',e.target.value)}/><button type="button" className="danger" onClick={()=>setF({...f,variants:f.variants.filter((_,j)=>j!==i)})}>✕</button></div>)}
  <button type="button" className="alt" onClick={()=>setF({...f,variants:[...f.variants,{size:'',color:'',stock:0,sku:('V'+Date.now()).toUpperCase()}]})}>+ Add variant</button>
  {err&&<p className="err">{err}</p>}<div className="row" style={{marginTop:12}}><button>Save changes</button><button type="button" className="danger" onClick={()=>done(false)}>Cancel</button></div></form></div>}
function ACategories(){const [k,setK]=useState(0),[c,err]=useLoad('/admin/categories',[k]),[n,setN]=useState(''),[m,setM]=useState('');
 const run=async(fn)=>{try{await fn();setM('');setK(k+1)}catch(e){setM(e.message)}};
 return <><form className="box row" onSubmit={e=>{e.preventDefault();run(async()=>{await api('/admin/categories','POST',{name:n});setN('')})}}><input required placeholder="New category name" value={n} onChange={e=>setN(e.target.value)}/><button>Add category</button></form>
  {(err||m)&&<p className="err">{err||m}</p>}<table><thead><tr><th>Name</th><th>Status</th><th></th></tr></thead><tbody>{c?.map(x=><tr key={x._id}><td>{x.name}</td><td><span className={'badge '+(x.isActive?'s-Delivered':'s-Cancelled')}>{x.isActive?'Active':'Hidden'}</span></td>
  <td><button className="alt" onClick={()=>{const v=prompt('Rename category',x.name);v&&run(()=>api('/admin/categories/'+x._id,'PUT',{name:v}))}}>✏️ Rename</button> <button onClick={()=>run(()=>api('/admin/categories/'+x._id,'PUT',{isActive:!x.isActive}))}>{x.isActive?'Hide':'Show'}</button> <button className="danger" onClick={()=>confirm('Delete category?')&&run(()=>api('/admin/categories/'+x._id,'DELETE'))}>Delete</button></td></tr>)}</tbody></table></>}

function useReveal(){useEffect(()=>{const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);setTimeout(()=>e.target.classList.remove('rv','in'),900)}}),{threshold:.08});
 const scan=()=>document.querySelectorAll('.card,.box,.feats>div,table').forEach(el=>{if(!el.dataset.rv){el.dataset.rv=1;el.style.setProperty('--d',(el.parentElement&&[...el.parentElement.children].indexOf(el)%6)*70+'ms');el.classList.add('rv');io.observe(el)}});
 const mo=new MutationObserver(scan);mo.observe(document.body,{childList:true,subtree:true});scan();return()=>{io.disconnect();mo.disconnect()}},[])}
function Splash({onDone}){const [out,setOut]=useState(false);
 useEffect(()=>{const a=setTimeout(()=>setOut(true),2800),b=setTimeout(onDone,3500);return()=>{clearTimeout(a);clearTimeout(b)}},[]);
 return <div className={'splash'+(out?' out':'')}><i className="blob b1"/><i className="blob b2"/><i className="blob b3"/>
  <div className="sicon"><span className="ring"/><span className="ring r2"/>👗</div>
  <div className="slogo">{'Triveni Bastralaya'.split('').map((c,i)=><span key={i} style={{animationDelay:(500+i*90)+'ms'}}>{c===' '?'\u00A0':c}</span>)}</div>
  <div className="stag">Wear your story ✨</div><div className="sbar"><i/></div></div>}
function CountUp({to,money}){const [v,setV]=useState(0);useEffect(()=>{let r,t0;const f=t=>{t0=t0||t;const p=Math.min((t-t0)/1000,1);setV(Math.round(to*(1-Math.pow(1-p,3))));if(p<1)r=requestAnimationFrame(f)};r=requestAnimationFrame(f);return()=>cancelAnimationFrame(r)},[to]);return money?inr(v):v}
