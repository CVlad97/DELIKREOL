const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const root=process.env.CHECKOUT_SOURCE||process.cwd();
const read=(f)=>fs.readFileSync(join(root,f),'utf8');
const cart=read('src/pages/new/CartPage.tsx');
const edge=read('supabase/functions/checkout-order/index.ts');
function allowed(on,approved=false){
 const ts=require(require.resolve('typescript',{paths:[root]}));
 const section=edge.slice(edge.indexOf('const BASE_PAYMENT_PROVIDERS'),edge.indexOf('function corsHeaders'));
 const js=ts.transpileModule(section,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
 return vm.runInNewContext(js+'\nArray.from(resolveAllowedPaymentProviders())',{Deno:{env:{get:k=>k==='ENABLE_SUMUP_PAYMENT'?String(on):k==='DELIKREOL_SUMUP_MERCHANT_APPROVED'?String(approved):undefined}}});
}
test('the public cart submits selected provider without labeling the order cash on delivery',()=>{
 const create=cart.slice(cart.indexOf(' const createPublicOrder'),cart.indexOf(' const createSumUpCheckout'));
 assert.match(create,/payment_provider:\s*provider\b/);assert.doesNotMatch(create,/cash_on_delivery/);
});
test('checkout order accepts SumUp only when enabled; never accepts cash on delivery',()=>{
 assert.ok(allowed(true,true).includes('sumup'));
 assert.ok(!allowed(true,false).includes('sumup'));
 assert.ok(!allowed(false).includes('sumup'));
 assert.ok(!allowed(true).includes('cash_on_delivery'));
 assert.ok(allowed(false).includes('request_only'));
});
test('a new SumUp order does not tell the caterer to prepare before verification',()=>{
 assert.match(edge,/if \(partnerPhone && paymentProvider !== "sumup" && paymentProvider !== "request_only"\)/);
});
