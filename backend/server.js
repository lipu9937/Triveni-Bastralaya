require('dotenv').config();
const express=require('express'),mongoose=require('mongoose'),cors=require('cors'),helmet=require('helmet'),rateLimit=require('express-rate-limit'),bcrypt=require('bcryptjs'),jwt=require('jsonwebtoken'),crypto=require('crypto');
const {User,Category,Product,Cart,Order}=require('./models');
// const app=express();app.use(helmet({contentSecurityPolicy:false}),cors({origin:process.env.CLIENT_URL||true}),express.json());
const app = express();

// Render reverse proxy configuration
app.set('trust proxy', 1);

app.use(
    helmet({ contentSecurityPolicy: false }),
    cors({ origin: process.env.CLIENT_URL || true }),
    express.json()
);

const rz=process.env.RAZORPAY_KEY_ID&&process.env.RAZORPAY_KEY_SECRET?new(require('razorpay'))({key_id:process.env.RAZORPAY_KEY_ID,key_secret:process.env.RAZORPAY_KEY_SECRET}):null;
const ah=f=>(q,s,n)=>Promise.resolve(f(q,s,n)).catch(n);
const sign=u=>jwt.sign({id:u._id},process.env.JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN||'7d'});
const auth=ah(async(q,s,n)=>{try{const {id}=jwt.verify((q.headers.authorization||'').split(' ')[1],process.env.JWT_SECRET);q.user=await User.findById(id)}catch{}
 if(!q.user||!q.user.isActive)return s.status(401).json({message:'Please log in'});n()});
const admin=(q,s,n)=>q.user.role==='admin'?n():s.status(403).json({message:'Admins only'});
const slug=x=>x.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'-'+Date.now().toString(36);
const pub=u=>({id:u._id,name:u.name,email:u.email,role:u.role});
const r=express.Router();app.use('/api',r);
r.use('/auth',rateLimit({windowMs:15*60*1000,limit:100}));

// ---- Auth
r.post('/auth/register',ah(async(q,s)=>{const {name,email,password}=q.body;
 if(!name||!email||!password||password.length<6)return s.status(400).json({message:'Name, email and 6+ char password required'});
 if(await User.findOne({email}))return s.status(409).json({message:'Email already registered'});
 const u=await User.create({name,email,passwordHash:await bcrypt.hash(password,10)});s.status(201).json({token:sign(u),user:pub(u)})}));
r.post('/auth/login',ah(async(q,s)=>{const u=await User.findOne({email:(q.body.email||'').toLowerCase()});
 if(!u||!u.isActive||!(await bcrypt.compare(q.body.password||'',u.passwordHash)))return s.status(401).json({message:'Invalid credentials'});
 s.json({token:sign(u),user:pub(u)})}));
r.get('/auth/me',auth,(q,s)=>s.json({user:pub(q.user)}));

// ---- Catalog
r.get('/categories',ah(async(q,s)=>s.json(await Category.find({isActive:true}).sort('name'))));
r.get('/products',ah(async(q,s)=>{const f={isActive:true};
 if(q.query.q)f.name={$regex:q.query.q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),$options:'i'};
 if(q.query.category){const c=await Category.findOne({slug:q.query.category});f.category=c?c._id:null}
 if(q.query.featured)f.isFeatured=true;
 const sort={newest:'-createdAt',low:'salePrice',high:'-salePrice'}[q.query.sort]||'-createdAt';
 s.json(await Product.find(f).populate('category','name slug').sort(sort).limit(60))}));
r.get('/products/:id',ah(async(q,s)=>{const p=await Product.findOne({_id:q.params.id,isActive:true}).populate('category','name');p?s.json(p):s.status(404).json({message:'Not found'})}));

// ---- Cart
const cartOut=async u=>{const c=await Cart.findOne({user:u._id}).populate('items.product');return c?c.items.filter(i=>i.product).map(i=>{const v=i.product.variants.find(v=>v.sku===i.sku)||{};return {id:i._id,productId:i.product._id,name:i.product.name,image:i.product.images[0],sku:i.sku,size:v.size,color:v.color,stock:v.stock||0,price:i.product.salePrice||i.product.price,quantity:i.quantity}}):[]};
r.get('/cart',auth,ah(async(q,s)=>s.json(await cartOut(q.user))));
r.post('/cart/items',auth,ah(async(q,s)=>{const {productId,sku}=q.body,qty=Math.max(1,parseInt(q.body.quantity)||1);
 const p=await Product.findOne({_id:productId,isActive:true}),v=p&&p.variants.find(v=>v.sku===sku);
 if(!v||v.stock<1)return s.status(400).json({message:'Variant unavailable'});
 const c=(await Cart.findOne({user:q.user._id}))||new Cart({user:q.user._id,items:[]});
 const e=c.items.find(i=>i.sku===sku);if(e)e.quantity=Math.min(v.stock,e.quantity+qty);else c.items.push({product:p._id,sku,quantity:Math.min(v.stock,qty)});
 await c.save();s.json(await cartOut(q.user))}));
r.delete('/cart/items/:id',auth,ah(async(q,s)=>{await Cart.updateOne({user:q.user._id},{$pull:{items:{_id:q.params.id}}});s.json(await cartOut(q.user))}));

// ---- Orders (prices & stock always computed server-side)
const restock=async o=>{if(o.stockRestored)return;o.stockRestored=true;for(const i of o.items)await Product.updateOne({_id:i.product,'variants.sku':i.sku},{$inc:{'variants.$.stock':i.quantity}})};
r.post('/orders',auth,ah(async(q,s)=>{const {address,paymentMethod}=q.body;
 const need=['fullName','phone','street','city','state','postalCode'];
 if(!address||need.some(k=>!address[k]))return s.status(400).json({message:'Complete delivery address required'});
 if(!['COD','ONLINE'].includes(paymentMethod)||(paymentMethod==='ONLINE'&&!rz))return s.status(400).json({message:'Payment method unavailable'});
 const cart=await Cart.findOne({user:q.user._id}).populate('items.product');
 if(!cart||!cart.items.length)return s.status(400).json({message:'Cart is empty'});
 const items=[];for(const i of cart.items){const p=i.product,v=p&&p.isActive&&p.variants.find(v=>v.sku===i.sku);
  if(!v||v.stock<i.quantity)return s.status(400).json({message:`Not enough stock: ${p?p.name:'item'}`});
  items.push({product:p._id,name:p.name,sku:v.sku,size:v.size,color:v.color,price:p.salePrice||p.price,quantity:i.quantity})}
 const done=[];for(const i of items){const x=await Product.updateOne({_id:i.product,variants:{$elemMatch:{sku:i.sku,stock:{$gte:i.quantity}}}},{$inc:{'variants.$.stock':-i.quantity}});
  if(!x.modifiedCount){for(const d of done)await Product.updateOne({_id:d.product,'variants.sku':d.sku},{$inc:{'variants.$.stock':d.quantity}});return s.status(409).json({message:'Stock changed, please review your cart'})}done.push(i)}
 const subtotal=items.reduce((a,i)=>a+i.price*i.quantity,0),shippingCharge=subtotal>=999?0:79;
 const o=await Order.create({orderNumber:'TB'+Date.now(),user:q.user._id,items,shippingAddress:address,subtotal,shippingCharge,totalAmount:subtotal+shippingCharge,paymentMethod,paymentStatus:'Pending',statusHistory:[{status:'Order Placed',at:new Date()}]});
 if(paymentMethod==='COD'){await Cart.deleteOne({user:q.user._id});return s.status(201).json({order:o})}
 const ro=await rz.orders.create({amount:Math.round(o.totalAmount*100),currency:'INR',receipt:o.orderNumber});
 o.razorpayOrderId=ro.id;await o.save();
 s.status(201).json({order:o,razorpay:{orderId:ro.id,amount:ro.amount,keyId:process.env.RAZORPAY_KEY_ID}})}));
r.post('/payments/verify',auth,ah(async(q,s)=>{const {orderId,razorpay_order_id:a,razorpay_payment_id:b,razorpay_signature:c}=q.body;
 const o=await Order.findOne({_id:orderId,user:q.user._id,razorpayOrderId:a});if(!o)return s.status(404).json({message:'Order not found'});
 if(o.paymentStatus==='Paid')return s.json({order:o});
 const exp=crypto.createHmac('sha256',process.env.RAZORPAY_KEY_SECRET).update(a+'|'+b).digest('hex');
 if(!c||exp.length!==c.length||!crypto.timingSafeEqual(Buffer.from(exp),Buffer.from(c)))return s.status(400).json({message:'Invalid payment signature'});
 o.paymentStatus='Paid';o.razorpayPaymentId=b;o.orderStatus='Order Confirmed';o.statusHistory.push({status:'Order Confirmed',at:new Date()});await o.save();
 await Cart.deleteOne({user:q.user._id});s.json({order:o})}));
r.post('/payments/fail',auth,ah(async(q,s)=>{const o=await Order.findOne({_id:q.body.orderId,user:q.user._id});
 if(o&&o.paymentStatus==='Pending'&&o.paymentMethod==='ONLINE'){o.paymentStatus='Failed';o.orderStatus='Cancelled';o.statusHistory.push({status:'Cancelled',at:new Date()});await restock(o);await o.save()}s.json({ok:true})}));
r.get('/orders/my-orders',auth,ah(async(q,s)=>s.json(await Order.find({user:q.user._id,$or:[{paymentMethod:'COD'},{paymentStatus:{$ne:'Pending'}}]}).sort('-createdAt'))));
r.post('/orders/:id/cancel',auth,ah(async(q,s)=>{const o=await Order.findOne({_id:q.params.id,user:q.user._id});
 if(!o||!['Order Placed','Order Confirmed','Processing'].includes(o.orderStatus))return s.status(400).json({message:'Order cannot be cancelled'});
 o.orderStatus='Cancelled';if(o.paymentStatus==='Paid')o.paymentStatus='Refund Pending';o.statusHistory.push({status:'Cancelled',at:new Date()});await restock(o);await o.save();s.json(o)}));

// ---- Admin
const A=express.Router();r.use('/admin',auth,admin,A);
const STATUSES=['Order Placed','Order Confirmed','Processing','Packed','Shipped','Out for Delivery','Delivered','Cancelled'];
A.get('/dashboard',ah(async(q,s)=>{const live={orderStatus:{$ne:'Cancelled'},$or:[{paymentMethod:'COD'},{paymentStatus:'Paid'}]};
 const [rev]=await Order.aggregate([{$match:live},{$group:{_id:null,t:{$sum:'$totalAmount'}}}]);
 const byStatus=await Order.aggregate([{$group:{_id:'$orderStatus',n:{$sum:1}}}]);
 const low=await Product.aggregate([{$unwind:'$variants'},{$match:{'variants.stock':{$lte:5}}},{$project:{name:1,variants:1}},{$limit:20}]);
 s.json({revenue:rev?rev.t:0,orders:await Order.countDocuments(),products:await Product.countDocuments(),customers:await User.countDocuments({role:'customer'}),byStatus,lowStock:low,recent:await Order.find().sort('-createdAt').limit(5)})}));
A.get('/products',ah(async(q,s)=>s.json(await Product.find().populate('category','name').sort('-createdAt'))));
A.post('/products',ah(async(q,s)=>{const b=q.body;s.status(201).json(await Product.create({...b,slug:slug(b.name||'p')}))}));
A.put('/products/:id',ah(async(q,s)=>{delete q.body.slug;s.json(await Product.findByIdAndUpdate(q.params.id,q.body,{new:true,runValidators:true}))}));
A.delete('/products/:id',ah(async(q,s)=>{await Product.findByIdAndDelete(q.params.id);s.json({ok:true})}));
A.get('/categories',ah(async(q,s)=>s.json(await Category.find().sort('name'))));
A.put('/categories/:id',ah(async(q,s)=>{const u={};if(q.body.name)u.name=q.body.name;if(q.body.isActive!==undefined)u.isActive=!!q.body.isActive;s.json(await Category.findByIdAndUpdate(q.params.id,u,{new:true}))}));
A.post('/categories',ah(async(q,s)=>s.status(201).json(await Category.create({name:q.body.name,slug:slug(q.body.name||'c')}))));
A.delete('/categories/:id',ah(async(q,s)=>{if(await Product.exists({category:q.params.id}))return s.status(400).json({message:'Category has products'});await Category.findByIdAndDelete(q.params.id);s.json({ok:true})}));
A.get('/orders',ah(async(q,s)=>s.json(await Order.find().populate('user','name email').sort('-createdAt').limit(200))));
A.put('/orders/:id/status',ah(async(q,s)=>{if(!STATUSES.includes(q.body.status))return s.status(400).json({message:'Bad status'});
 const o=await Order.findById(q.params.id);if(!o)return s.status(404).json({message:'Not found'});
 o.orderStatus=q.body.status;if(q.body.status==='Delivered'&&o.paymentMethod==='COD')o.paymentStatus='Paid';
 if(q.body.status==='Cancelled')await restock(o);
 o.statusHistory.push({status:q.body.status,at:new Date(),by:q.user.email});await o.save();s.json(o)}));
A.get('/customers',ah(async(q,s)=>s.json(await User.find({role:'customer'}).select('-passwordHash').sort('-createdAt'))));
A.put('/customers/:id/status',ah(async(q,s)=>s.json(await User.findByIdAndUpdate(q.params.id,{isActive:!!q.body.isActive},{new:true}).select('-passwordHash'))));

// ---- Serve built frontend (frontend/dist) from the same server, if it exists
const dist=require('path').join(__dirname,'..','frontend','dist');
if(require('fs').existsSync(dist)){app.use(express.static(dist));app.get(/^\/(?!api\/).*/,(q,s)=>s.sendFile(require('path').join(dist,'index.html')))}
app.use((e,q,s,n)=>{console.error(e);s.status(e.name==='ValidationError'?400:500).json({message:e.name==='ValidationError'?e.message:'Server error'})});
if(!process.env.JWT_SECRET){if(process.env.NODE_ENV==='production'){console.error('JWT_SECRET is required');process.exit(1)}process.env.JWT_SECRET='dev-only-secret-change-me';console.warn('No JWT_SECRET in .env - using a dev-only secret.')}
const embedded=async()=>{const {MongoMemoryServer}=require('mongodb-memory-server'),fs=require('fs'),path=require('path'),dir=path.join(__dirname,'.data');fs.mkdirSync(dir,{recursive:true});
 const s=await MongoMemoryServer.create({instance:{dbPath:dir,storageEngine:'wiredTiger',port:27018}});return s.getUri('fashionhub')};
const connect=async()=>{let uri=process.env.MONGO_URI||'mongodb://127.0.0.1:27017/fashionhub';
 if(uri==='memory')return mongoose.connect(await embedded());
 try{await mongoose.connect(uri,{serverSelectionTimeoutMS:4000})}
 catch(e){if(!/127\.0\.0\.1|localhost/.test(uri))throw e;
  console.log('Local MongoDB not found - starting the built-in database instead (first run downloads MongoDB, ~100 MB; data is kept in backend/.data).');
  await mongoose.disconnect().catch(()=>{});await mongoose.connect(await embedded())}};
// connect().then(()=>require('./bootstrap')()).then(()=>app.listen(process.env.PORT||5000,()=>console.log('API running on http://localhost:'+(process.env.PORT||5000)))).catch(e=>{console.error('Startup failed:',e.message);process.exit(1)});

const PORT = process.env.PORT || 5000;

connect()
    .then(() => require('./bootstrap')())
    .then(() => {
        app.listen(PORT, '0.0.0.0', () => {
            console.log(`API running on port ${PORT}`);
        });
    })
    .catch(error => {
        console.error('Startup failed:', error);
        process.exit(1);
    });


