// Runs automatically on every `npm run dev` / `npm start`. Safe to run repeatedly.
const bcrypt=require('bcryptjs');const {User,Category,Product}=require('./models');
const img=id=>`https://images.unsplash.com/${id}?w=600&q=70`;
module.exports=async()=>{
 const email=(process.env.ADMIN_EMAIL||'admin@fashionhub.com').toLowerCase(),password=process.env.ADMIN_PASSWORD||'Admin@123';
 await Product.updateMany({brand:'FashionHub'},{brand:'Triveni Bastralaya'});
 let a=await User.findOne({email});
 if(!a){await User.create({name:process.env.ADMIN_NAME||'Admin',email,passwordHash:await bcrypt.hash(password,10),role:'admin'});console.log(`Admin created: ${email} / ${password}`)}
 else if(a.role!=='admin'){a.role='admin';await a.save()}
 if(await Category.countDocuments())return;
 const cats={};for(const n of ['Men','Women','Kids','T-Shirts','Jeans','Dresses','Hoodies','Jackets'])cats[n]=await Category.create({name:n,slug:n.toLowerCase()});
 if(await Product.countDocuments())return;
 const V=(p,cols)=>['S','M','L','XL'].flatMap(s=>cols.map(c=>({size:s,color:c,sku:`${p}-${s}-${c}`.toUpperCase(),stock:s==='XL'?2:10})));
 const P=[['Classic White Tee','T-Shirts',499,399,'photo-1521572163474-6864f9cf17ab',['White','Black']],['Slim Fit Blue Jeans','Jeans',1999,1499,'photo-1542272604-787c3835535d',['Blue','Black']],['Floral Summer Dress','Dresses',2499,1799,'photo-1595777457583-95e059d581b8',['Red','Green']],['Cozy Pullover Hoodie','Hoodies',1799,1299,'photo-1556821840-3a63f95609a7',['Grey','Navy']],['Denim Jacket','Jackets',2999,2299,'photo-1551028719-00167b16eac5',['Blue']],['Graphic Street Tee','T-Shirts',699,549,'photo-1503341504253-dff4815485f1',['Black','White']],['Kids Play Hoodie','Kids',999,799,'photo-1519238263530-99bdd11df2ea',['Yellow','Blue']],['Women Casual Top','Women',899,699,'photo-1485968579580-b6d095142e6e',['Pink','White']]];
 for(const [i,[n,c,pr,sp,im,cl]] of P.entries())await Product.create({name:n,slug:n.toLowerCase().replace(/\W+/g,'-'),description:'Premium quality fabric, comfortable fit, easy care.',category:cats[c]._id,brand:'Triveni Bastralaya',images:[img(im)],price:pr,salePrice:sp,variants:V('P'+i,cl),isFeatured:i<4});
 console.log('Default categories and demo products added');
};
