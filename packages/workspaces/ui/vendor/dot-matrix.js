"use strict";(()=>{var se,xo,Yr,Om,ft,Br,Gr,Wr,Be,oe,Gt,Fr,Ye,He,we,gm,re={},ne=[],Nm=/acit|ex(?:s|g|n|p|$)|rph|grid|ows|mnc|ntw|ine[ch]|zoo|^ord|itera/i,ie=Array.isArray;function mt(o,t){for(var e in t)o[e]=t[e];return o}function Ge(o){o&&o.parentNode&&o.parentNode.removeChild(o)}function We(o,t,e){var n,r,a,i={};for(a in t)a=="key"?n=t[a]:a=="ref"?r=t[a]:i[a]=t[a];if(arguments.length>2&&(i.children=arguments.length>3?se.call(arguments,2):e),typeof o=="function"&&o.defaultProps!=null)for(a in o.defaultProps)i[a]===void 0&&(i[a]=o.defaultProps[a]);return te(o,i,n,r,null)}function te(o,t,e,n,r){var a={type:o,props:t,key:e,ref:n,__k:null,__:null,__b:0,__e:null,__c:null,constructor:void 0,__v:r??++Yr,__i:-1,__u:0};return r==null&&xo.vnode!=null&&xo.vnode(a),a}function At(o){return o.children}function ee(o,t){this.props=o,this.context=t}function Dt(o,t){if(t==null)return o.__?Dt(o.__,o.__i+1):null;for(var e;t<o.__k.length;t++)if((e=o.__k[t])!=null&&e.__e!=null)return e.__e;return typeof o.type=="function"?Dt(o):null}function Lm(o){if(o.__P&&o.__d){var t=o.__v,e=t.__e,n=[],r=[],a=mt({},t);a.__v=t.__v+1,xo.vnode&&xo.vnode(a),Fe(o.__P,a,t,o.__n,o.__P.namespaceURI,32&t.__u?[e]:null,n,e??Dt(t),!!(32&t.__u),r),a.__v=t.__v,a.__.__k[a.__i]=a,qr(n,a,r),t.__e=t.__=null,a.__e!=e&&$r(a)}}function $r(o){if((o=o.__)!=null&&o.__c!=null)return o.__e=o.__c.base=null,o.__k.some(function(t){if(t!=null&&t.__e!=null)return o.__e=o.__c.base=t.__e}),$r(o)}function Hr(o){(!o.__d&&(o.__d=!0)&&ft.push(o)&&!ae.__r++||Br!=xo.debounceRendering)&&((Br=xo.debounceRendering)||Gr)(ae)}function ae(){try{for(var o,t=1;ft.length;)ft.length>t&&ft.sort(Wr),o=ft.shift(),t=ft.length,Lm(o)}finally{ft.length=ae.__r=0}}function Xr(o,t,e,n,r,a,i,c,s,l,p){var m,M,f,x,y,_,d,u=n&&n.__k||ne,C=t.length;for(s=Bm(e,t,u,s,C),m=0;m<C;m++)(f=e.__k[m])!=null&&(M=f.__i!=-1&&u[f.__i]||re,f.__i=m,_=Fe(o,f,M,r,a,i,c,s,l,p),x=f.__e,f.ref&&M.ref!=f.ref&&(M.ref&&$e(M.ref,null,f),p.push(f.ref,f.__c||x,f)),y==null&&x!=null&&(y=x),(d=!!(4&f.__u))||M.__k===f.__k?(s=Ur(f,s,o,d),d&&M.__e&&(M.__e=null)):typeof f.type=="function"&&_!==void 0?s=_:x&&(s=x.nextSibling),f.__u&=-7);return e.__e=y,s}function Bm(o,t,e,n,r){var a,i,c,s,l,p=e.length,m=p,M=0;for(o.__k=new Array(r),a=0;a<r;a++)(i=t[a])!=null&&typeof i!="boolean"&&typeof i!="function"?(typeof i=="string"||typeof i=="number"||typeof i=="bigint"||i.constructor==String?i=o.__k[a]=te(null,i,null,null,null):ie(i)?i=o.__k[a]=te(At,{children:i},null,null,null):i.constructor===void 0&&i.__b>0?i=o.__k[a]=te(i.type,i.props,i.key,i.ref?i.ref:null,i.__v):o.__k[a]=i,s=a+M,i.__=o,i.__b=o.__b+1,c=null,(l=i.__i=Hm(i,e,s,m))!=-1&&(m--,(c=e[l])&&(c.__u|=2)),c==null||c.__v==null?(l==-1&&(r>p?M--:r<p&&M++),typeof i.type!="function"&&(i.__u|=4)):l!=s&&(l==s-1?M--:l==s+1?M++:(l>s?M--:M++,i.__u|=4))):o.__k[a]=null;if(m)for(a=0;a<p;a++)(c=e[a])!=null&&(2&c.__u)==0&&(c.__e==n&&(n=Dt(c)),Kr(c,c));return n}function Ur(o,t,e,n){var r,a;if(typeof o.type=="function"){for(r=o.__k,a=0;r&&a<r.length;a++)r[a]&&(r[a].__=o,t=Ur(r[a],t,e,n));return t}o.__e!=t&&(n&&(t&&o.type&&!t.parentNode&&(t=Dt(o)),e.insertBefore(o.__e,t||null)),t=o.__e);do t=t&&t.nextSibling;while(t!=null&&t.nodeType==8);return t}function Hm(o,t,e,n){var r,a,i,c=o.key,s=o.type,l=t[e],p=l!=null&&(2&l.__u)==0;if(l===null&&c==null||p&&c==l.key&&s==l.type)return e;if(n>(p?1:0)){for(r=e-1,a=e+1;r>=0||a<t.length;)if((l=t[i=r>=0?r--:a++])!=null&&(2&l.__u)==0&&c==l.key&&s==l.type)return i}return-1}function wr(o,t,e){t[0]=="-"?o.setProperty(t,e??""):o[t]=e==null?"":typeof e!="number"||Nm.test(t)?e:e+"px"}function zt(o,t,e,n,r){var a,i;o:if(t=="style")if(typeof e=="string")o.style.cssText=e;else{if(typeof n=="string"&&(o.style.cssText=n=""),n)for(t in n)e&&t in e||wr(o.style,t,"");if(e)for(t in e)n&&e[t]==n[t]||wr(o.style,t,e[t])}else if(t[0]=="o"&&t[1]=="n")a=t!=(t=t.replace(Fr,"$1")),i=t.toLowerCase(),t=i in o||t=="onFocusOut"||t=="onFocusIn"?i.slice(2):t.slice(2),o.l||(o.l={}),o.l[t+a]=e,e?n?e[Gt]=n[Gt]:(e[Gt]=Ye,o.addEventListener(t,a?we:He,a)):o.removeEventListener(t,a?we:He,a);else{if(r=="http://www.w3.org/2000/svg")t=t.replace(/xlink(H|:h)/,"h").replace(/sName$/,"s");else if(t!="width"&&t!="height"&&t!="href"&&t!="list"&&t!="form"&&t!="tabIndex"&&t!="download"&&t!="rowSpan"&&t!="colSpan"&&t!="role"&&t!="popover"&&t in o)try{o[t]=e??"";break o}catch{}typeof e=="function"||(e==null||e===!1&&t[4]!="-"?o.removeAttribute(t):o.setAttribute(t,t=="popover"&&e==1?"":e))}}function kr(o){return function(t){if(this.l){var e=this.l[t.type+o];if(t[oe]==null)t[oe]=Ye++;else if(t[oe]<e[Gt])return;return e(xo.event?xo.event(t):t)}}}function Fe(o,t,e,n,r,a,i,c,s,l){var p,m,M,f,x,y,_,d,u,C,R,A,w,O,S,N=t.type;if(t.constructor!==void 0)return null;128&e.__u&&(s=!!(32&e.__u),a=[c=t.__e=e.__e]),(p=xo.__b)&&p(t);o:if(typeof N=="function")try{if(d=t.props,u=N.prototype&&N.prototype.render,C=(p=N.contextType)&&n[p.__c],R=p?C?C.props.value:p.__:n,e.__c?_=(m=t.__c=e.__c).__=m.__E:(u?t.__c=m=new N(d,R):(t.__c=m=new ee(d,R),m.constructor=N,m.render=km),C&&C.sub(m),m.state||(m.state={}),m.__n=n,M=m.__d=!0,m.__h=[],m._sb=[]),u&&m.__s==null&&(m.__s=m.state),u&&N.getDerivedStateFromProps!=null&&(m.__s==m.state&&(m.__s=mt({},m.__s)),mt(m.__s,N.getDerivedStateFromProps(d,m.__s))),f=m.props,x=m.state,m.__v=t,M)u&&N.getDerivedStateFromProps==null&&m.componentWillMount!=null&&m.componentWillMount(),u&&m.componentDidMount!=null&&m.__h.push(m.componentDidMount);else{if(u&&N.getDerivedStateFromProps==null&&d!==f&&m.componentWillReceiveProps!=null&&m.componentWillReceiveProps(d,R),t.__v==e.__v||!m.__e&&m.shouldComponentUpdate!=null&&m.shouldComponentUpdate(d,m.__s,R)===!1){t.__v!=e.__v&&(m.props=d,m.state=m.__s,m.__d=!1),t.__e=e.__e,t.__k=e.__k,t.__k.some(function(L){L&&(L.__=t)}),ne.push.apply(m.__h,m._sb),m._sb=[],m.__h.length&&i.push(m);break o}m.componentWillUpdate!=null&&m.componentWillUpdate(d,m.__s,R),u&&m.componentDidUpdate!=null&&m.__h.push(function(){m.componentDidUpdate(f,x,y)})}if(m.context=R,m.props=d,m.__P=o,m.__e=!1,A=xo.__r,w=0,u)m.state=m.__s,m.__d=!1,A&&A(t),p=m.render(m.props,m.state,m.context),ne.push.apply(m.__h,m._sb),m._sb=[];else do m.__d=!1,A&&A(t),p=m.render(m.props,m.state,m.context),m.state=m.__s;while(m.__d&&++w<25);m.state=m.__s,m.getChildContext!=null&&(n=mt(mt({},n),m.getChildContext())),u&&!M&&m.getSnapshotBeforeUpdate!=null&&(y=m.getSnapshotBeforeUpdate(f,x)),O=p!=null&&p.type===At&&p.key==null?Vr(p.props.children):p,c=Xr(o,ie(O)?O:[O],t,e,n,r,a,i,c,s,l),m.base=t.__e,t.__u&=-161,m.__h.length&&i.push(m),_&&(m.__E=m.__=null)}catch(L){if(t.__v=null,s||a!=null)if(L.then){for(t.__u|=s?160:128;c&&c.nodeType==8&&c.nextSibling;)c=c.nextSibling;a[a.indexOf(c)]=null,t.__e=c}else{for(S=a.length;S--;)Ge(a[S]);ke(t)}else t.__e=e.__e,t.__k=e.__k,L.then||ke(t);xo.__e(L,t,e)}else a==null&&t.__v==e.__v?(t.__k=e.__k,t.__e=e.__e):c=t.__e=wm(e.__e,t,e,n,r,a,i,s,l);return(p=xo.diffed)&&p(t),128&t.__u?void 0:c}function ke(o){o&&(o.__c&&(o.__c.__e=!0),o.__k&&o.__k.some(ke))}function qr(o,t,e){for(var n=0;n<e.length;n++)$e(e[n],e[++n],e[++n]);xo.__c&&xo.__c(t,o),o.some(function(r){try{o=r.__h,r.__h=[],o.some(function(a){a.call(r)})}catch(a){xo.__e(a,r.__v)}})}function Vr(o){return typeof o!="object"||o==null||o.__b>0?o:ie(o)?o.map(Vr):mt({},o)}function wm(o,t,e,n,r,a,i,c,s){var l,p,m,M,f,x,y,_=e.props||re,d=t.props,u=t.type;if(u=="svg"?r="http://www.w3.org/2000/svg":u=="math"?r="http://www.w3.org/1998/Math/MathML":r||(r="http://www.w3.org/1999/xhtml"),a!=null){for(l=0;l<a.length;l++)if((f=a[l])&&"setAttribute"in f==!!u&&(u?f.localName==u:f.nodeType==3)){o=f,a[l]=null;break}}if(o==null){if(u==null)return document.createTextNode(d);o=document.createElementNS(r,u,d.is&&d),c&&(xo.__m&&xo.__m(t,a),c=!1),a=null}if(u==null)_===d||c&&o.data==d||(o.data=d);else{if(a=a&&se.call(o.childNodes),!c&&a!=null)for(_={},l=0;l<o.attributes.length;l++)_[(f=o.attributes[l]).name]=f.value;for(l in _)f=_[l],l=="dangerouslySetInnerHTML"?m=f:l=="children"||l in d||l=="value"&&"defaultValue"in d||l=="checked"&&"defaultChecked"in d||zt(o,l,null,f,r);for(l in d)f=d[l],l=="children"?M=f:l=="dangerouslySetInnerHTML"?p=f:l=="value"?x=f:l=="checked"?y=f:c&&typeof f!="function"||_[l]===f||zt(o,l,f,_[l],r);if(p)c||m&&(p.__html==m.__html||p.__html==o.innerHTML)||(o.innerHTML=p.__html),t.__k=[];else if(m&&(o.innerHTML=""),Xr(t.type=="template"?o.content:o,ie(M)?M:[M],t,e,n,u=="foreignObject"?"http://www.w3.org/1999/xhtml":r,a,i,a?a[0]:e.__k&&Dt(e,0),c,s),a!=null)for(l=a.length;l--;)Ge(a[l]);c||(l="value",u=="progress"&&x==null?o.removeAttribute("value"):x!=null&&(x!==o[l]||u=="progress"&&!x||u=="option"&&x!=_[l])&&zt(o,l,x,_[l],r),l="checked",y!=null&&y!=o[l]&&zt(o,l,y,_[l],r))}return o}function $e(o,t,e){try{if(typeof o=="function"){var n=typeof o.__u=="function";n&&o.__u(),n&&t==null||(o.__u=o(t))}else o.current=t}catch(r){xo.__e(r,e)}}function Kr(o,t,e){var n,r;if(xo.unmount&&xo.unmount(o),(n=o.ref)&&(n.current&&n.current!=o.__e||$e(n,null,t)),(n=o.__c)!=null){if(n.componentWillUnmount)try{n.componentWillUnmount()}catch(a){xo.__e(a,t)}n.base=n.__P=null}if(n=o.__k)for(r=0;r<n.length;r++)n[r]&&Kr(n[r],t,e||typeof o.type!="function");e||Ge(o.__e),o.__c=o.__=o.__e=void 0}function km(o,t,e){return this.constructor(o,e)}function Xe(o,t,e){var n,r,a,i;t==document&&(t=document.documentElement),xo.__&&xo.__(o,t),r=(n=typeof e=="function")?null:e&&e.__k||t.__k,a=[],i=[],Fe(t,o=(!n&&e||t).__k=We(At,null,[o]),r||re,re,t.namespaceURI,!n&&e?[e]:r?null:t.firstChild?se.call(t.childNodes):null,a,!n&&e?e:r?r.__e:t.firstChild,n,i),qr(a,o,i)}se=ne.slice,xo={__e:function(o,t,e,n){for(var r,a,i;t=t.__;)if((r=t.__c)&&!r.__)try{if((a=r.constructor)&&a.getDerivedStateFromError!=null&&(r.setState(a.getDerivedStateFromError(o)),i=r.__d),r.componentDidCatch!=null&&(r.componentDidCatch(o,n||{}),i=r.__d),i)return r.__E=r}catch(c){o=c}throw o}},Yr=0,Om=function(o){return o!=null&&o.constructor===void 0},ee.prototype.setState=function(o,t){var e;e=this.__s!=null&&this.__s!=this.state?this.__s:this.__s=mt({},this.state),typeof o=="function"&&(o=o(mt({},e),this.props)),o&&mt(e,o),o!=null&&this.__v&&(t&&this._sb.push(t),Hr(this))},ee.prototype.forceUpdate=function(o){this.__v&&(this.__e=!0,o&&this.__h.push(o),Hr(this))},ee.prototype.render=At,ft=[],Gr=typeof Promise=="function"?Promise.prototype.then.bind(Promise.resolve()):setTimeout,Wr=function(o,t){return o.__v.__b-t.__v.__b},ae.__r=0,Be=Math.random().toString(8),oe="__d"+Be,Gt="__a"+Be,Fr=/(PointerCapture)$|Capture$/i,Ye=0,He=kr(!1),we=kr(!0),gm=0;var Wt,Mo,Ue,Zr,Ft=0,rn=[],vo=xo,Qr=vo.__b,Jr=vo.__r,jr=vo.diffed,zr=vo.__c,on=vo.unmount,tn=vo.__;function Ve(o,t){vo.__h&&vo.__h(Mo,o,Ft||t),Ft=0;var e=Mo.__H||(Mo.__H={__:[],__h:[]});return o>=e.__.length&&e.__.push({}),e.__[o]}function $t(o){return Ft=1,Ym(an,o)}function Ym(o,t,e){var n=Ve(Wt++,2);if(n.t=o,!n.__c&&(n.__=[e?e(t):an(void 0,t),function(c){var s=n.__N?n.__N[0]:n.__[0],l=n.t(s,c);s!==l&&(n.__N=[l,n.__[1]],n.__c.setState({}))}],n.__c=Mo,!Mo.__f)){var r=function(c,s,l){if(!n.__c.__H)return!0;var p=n.__c.__H.__.filter(function(M){return M.__c});if(p.every(function(M){return!M.__N}))return!a||a.call(this,c,s,l);var m=n.__c.props!==c;return p.some(function(M){if(M.__N){var f=M.__[0];M.__=M.__N,M.__N=void 0,f!==M.__[0]&&(m=!0)}}),a&&a.call(this,c,s,l)||m};Mo.__f=!0;var a=Mo.shouldComponentUpdate,i=Mo.componentWillUpdate;Mo.componentWillUpdate=function(c,s,l){if(this.__e){var p=a;a=void 0,r(c,s,l),a=p}i&&i.call(this,c,s,l)},Mo.shouldComponentUpdate=r}return n.__N||n.__}function Xt(o,t){var e=Ve(Wt++,3);!vo.__s&&nn(e.__H,t)&&(e.__=o,e.u=t,Mo.__H.__h.push(e))}function Et(o){return Ft=5,$(function(){return{current:o}},[])}function $(o,t){var e=Ve(Wt++,7);return nn(e.__H,t)&&(e.__=o(),e.__H=t,e.__h=o),e.__}function ce(o,t){return Ft=8,$(function(){return o},t)}function Gm(){for(var o;o=rn.shift();){var t=o.__H;if(o.__P&&t)try{t.__h.some(me),t.__h.some(qe),t.__h=[]}catch(e){t.__h=[],vo.__e(e,o.__v)}}}vo.__b=function(o){Mo=null,Qr&&Qr(o)},vo.__=function(o,t){o&&t.__k&&t.__k.__m&&(o.__m=t.__k.__m),tn&&tn(o,t)},vo.__r=function(o){Jr&&Jr(o),Wt=0;var t=(Mo=o.__c).__H;t&&(Ue===Mo?(t.__h=[],Mo.__h=[],t.__.some(function(e){e.__N&&(e.__=e.__N),e.u=e.__N=void 0})):(t.__h.some(me),t.__h.some(qe),t.__h=[],Wt=0)),Ue=Mo},vo.diffed=function(o){jr&&jr(o);var t=o.__c;t&&t.__H&&(t.__H.__h.length&&(rn.push(t)!==1&&Zr===vo.requestAnimationFrame||((Zr=vo.requestAnimationFrame)||Wm)(Gm)),t.__H.__.some(function(e){e.u&&(e.__H=e.u),e.u=void 0})),Ue=Mo=null},vo.__c=function(o,t){t.some(function(e){try{e.__h.some(me),e.__h=e.__h.filter(function(n){return!n.__||qe(n)})}catch(n){t.some(function(r){r.__h&&(r.__h=[])}),t=[],vo.__e(n,e.__v)}}),zr&&zr(o,t)},vo.unmount=function(o){on&&on(o);var t,e=o.__c;e&&e.__H&&(e.__H.__.some(function(n){try{me(n)}catch(r){t=r}}),e.__H=void 0,t&&vo.__e(t,e.__v))};var en=typeof requestAnimationFrame=="function";function Wm(o){var t,e=function(){clearTimeout(n),en&&cancelAnimationFrame(t),setTimeout(o)},n=setTimeout(e,35);en&&(t=requestAnimationFrame(e))}function me(o){var t=Mo,e=o.__c;typeof e=="function"&&(o.__c=void 0,e()),Mo=t}function qe(o){var t=Mo;o.__c=o.__(),Mo=t}function nn(o,t){return!o||o.length!==t.length||t.some(function(e,n){return e!==o[n]})}function an(o,t){return typeof t=="function"?t(o):t}var Ff=720*60*1e3;var $f=720*60*1e3;var Xf=1800*1e3;var Uf=3600*1e3;var sn=100;var qf=600*1e3;var Vf=600*1e3;var mn=()=>{try{return window.parent.location.origin!==window.location.origin}catch{return!0}};var Fm=null,cn=()=>Fm??(Fm=mn()),Ut=o=>cn()?window.setTimeout(()=>o(performance.now()),sn):window.requestAnimationFrame(o),Ke=o=>{cn()?window.clearTimeout(o):window.cancelAnimationFrame(o)};function b(){let[o,t]=$t(!1);return Xt(()=>{let e=window.matchMedia("(prefers-reduced-motion: reduce)"),n=()=>{t(e.matches)};return n(),e.addEventListener("change",n),()=>{e.removeEventListener("change",n)}},[]),o}function G({active:o,cycleMsBase:t,speed:e=1}){let[n,r]=$t(0);return Xt(()=>{if(!o){r(0);return}let a=e>0?e:1,i=t/a,c=i>0&&Number.isFinite(i)?i:1e3,s=performance.now(),l=0,p=m=>{let M=((m-s)%c+c)%c;r(M/c),l=Ut(p)};return l=Ut(p),()=>Ke(l)},[o,t,e]),n}var qt=new Set,vt=null;function $m(o){qt.forEach(t=>{t(o)})}function ln(o){$m(o),qt.size>0?vt=Ut(ln):vt=null}function Xm(o){return qt.add(o),vt===null&&(vt=Ut(ln)),()=>{qt.delete(o),qt.size===0&&vt!==null&&(Ke(vt),vt=null)}}function ao({active:o,cycleMsBase:t,steps:e,speed:n=1,idleStep:r=0}){let a=Math.max(1,Math.floor(e)),i=n>0?n:1,s=t/i/a,l=s>0&&Number.isFinite(s)?s:1,p=l*a,[m,M]=$t(()=>o?0:r),f=Et(0),x=Et(!1),y=Et(r);return Xt(()=>{if(!o){x.current=!1,y.current=r,M(r);return}let _=d=>{x.current||(f.current=d,x.current=!0);let u=Math.max(0,d-f.current),C=Math.floor(u%p/l)%a;C!==y.current&&(y.current=C,M(C))};return _(performance.now()),Xm(_)},[o,p,r,a,l]),o?m:r}function D({animated:o=!1,hoverAnimated:t=!1,speed:e=1}){let n=e>0?e:1,r=!!(o&&!t),[a,i]=$t("idle"),c=Et([]),s=Et(0),l=ce(()=>{for(let f=0;f<c.current.length;f+=1)window.clearTimeout(c.current[f]);c.current=[]},[]);Xt(()=>(s.current+=1,l(),l),[r,t,l]);let p=ce(()=>{if(!t||r)return;l();let f=++s.current;i("collapse");let x=Math.max(1,Math.round(300/n)),y=window.setTimeout(()=>{s.current===f&&i("hoverRipple")},x);c.current.push(y)},[t,r,n,l]),m=ce(()=>{!t||r||(s.current+=1,l(),i("idle"))},[t,r,l]),M=r?"loadingRipple":t?a:"idle";return $(()=>({phase:M,onMouseEnter:p,onMouseLeave:m}),[M,p,m])}var Um=0;function h(o,t,e,n,r,a){t||(t={});var i,c,s=t;if("ref"in s)for(c in s={},t)c=="ref"?i=t[c]:s[c]=t[c];var l={type:o,props:s,key:e,ref:i,__k:null,__:null,__b:0,__e:null,__c:null,constructor:void 0,__v:--Um,__i:-1,__u:0,__source:r,__self:a};if(typeof o=="function"&&(i=o.defaultProps))for(c in i)s[c]===void 0&&(s[c]=i[c]);return xo.vnode&&xo.vnode(l),l}var qm={"solid-theme":{fill:"var(--color-dot-on)",glow:"var(--color-dot-on)"},"solid-mint":{fill:"#34d399",glow:"#34d399"},"grad-sunset":{fill:"linear-gradient(135deg, #ff5f6d 0%, #ffc371 52%, #ffe29a 100%)",glow:"#ff8b73"},"grad-ocean":{fill:"linear-gradient(140deg, #00c6ff 0%, #0072ff 48%, #4facfe 100%)",glow:"#2f8fff"},"grad-neon":{fill:"linear-gradient(145deg, #b4ff39 0%, #39ffb6 46%, #00d4ff 100%)",glow:"#59ffc8"},"grad-aurora":{fill:"linear-gradient(145deg, #ff3cac 0%, #784ba0 45%, #2b86c5 100%)",glow:"#9c64bf"},"grad-fire":{fill:"linear-gradient(145deg, #ff512f 0%, #dd2476 45%, #ffb347 100%)",glow:"#f96a5f"},"grad-prism":{fill:"linear-gradient(145deg, #12c2e9 0%, #c471ed 45%, #f64f59 100%)",glow:"#9e7de8"}};function Q(o,t){if(!t)return{resolvedColor:o,dotFill:o};let e=qm[t];return e?{resolvedColor:e.glow,dotFill:e.fill}:{resolvedColor:o,dotFill:o}}function H(...o){return o.filter(Boolean).join(" ")}var Po=5,Co=Math.floor(Po/2),pn=Array.from({length:Po},(o,t)=>t),Vm=Math.hypot(Co,Co),Rt=pn.flatMap(o=>pn.map(t=>U(o,t))),Km=Rt.filter(o=>{let{row:t,col:e}=Qo(o);return Math.abs(t-Co)+Math.abs(e-Co)<=2}),Zm=Rt.filter(o=>{let{row:t,col:e}=Qo(o);return t===0||t===Po-1||e===0||e===Po-1}),Qm=Rt.filter(o=>{let{row:t,col:e}=Qo(o);return t===Co||e===Co}),Jm=Rt.filter(o=>{let{row:t,col:e}=Qo(o),n=Math.hypot(t-Co,e-Co);return Math.round(n)===1||Math.round(n)===2}),jm=Rt.filter(o=>{let{row:t,col:e}=Qo(o),n=e-Co,r=t-Co,a=Math.atan2(r,n),i=Math.hypot(n,r);return Math.abs(Math.sin(3*a))>.6&&i>=1}),zm={diamond:Km,full:Rt,outline:Zm,rose:jm,cross:Qm,rings:Jm};function yo(o="diamond"){return zm[o]}function U(o,t){return o*Po+t}function Qo(o){return{row:Math.floor(o/Po),col:o%Po}}function oc(o){let{row:t,col:e}=Qo(o);return Math.hypot(t-Co,e-Co)}function tc(o){let{row:t,col:e}=Qo(o);return Math.atan2(t-Co,e-Co)}function ec(o){let{row:t,col:e}=Qo(o);return Math.hypot(t-Co,e-Co)/Vm}function rc(o){let{row:t,col:e}=Qo(o);return Math.abs(t-Co)+Math.abs(e-Co)}var Eo=Po,c0=Math.floor(Po/2),ht=Eo*Eo,nc=(Eo-1)*2;function hn(o){let{row:t,col:e}=Qo(o);return(t+(Eo-1-e))/nc}function ac(){let o=new Array(ht),t=(n,r)=>U(n,r),e=0;for(let n=0;n<Eo;n+=1)if(n%2===0)for(let r=0;r<Eo;r+=1)o[t(n,r)]=e,e+=1;else for(let r=Eo-1;r>=0;r-=1)o[t(n,r)]=e,e+=1;return o}var l0=ac();function sc(){let o=new Array(ht),t=0,e=Eo-1,n=0,r=Eo-1,a=0;for(;t<=e&&n<=r;){for(let i=n;i<=r;i+=1)o[U(t,i)]=a,a+=1;for(let i=t+1;i<=e;i+=1)o[U(i,r)]=a,a+=1;if(t<e)for(let i=r-1;i>=n;i-=1)o[U(e,i)]=a,a+=1;if(n<r)for(let i=e-1;i>t;i-=1)o[U(i,n)]=a,a+=1;t+=1,e-=1,n+=1,r-=1}return o}var _n=sc();function Mn(o){return _n[o]/(ht-1)}function yn(o){return _n[o]}function ic(){let o=new Array(ht).fill(-1),t=[[0,0],[0,1],[0,2],[0,3],[0,4],[1,4],[2,4],[3,4],[4,4],[4,3],[4,2],[4,1],[4,0],[3,0],[2,0],[1,0]];for(let e=0;e<t.length;e+=1){let[n,r]=t[e];o[U(n,r)]=e}return o}function mc(){let o=new Array(ht).fill(-1),t=[[1,1],[2,1],[3,1],[3,2],[3,3],[2,3],[1,3],[1,2]];for(let e=0;e<t.length;e+=1){let[n,r]=t[e];o[U(n,r)]=e}return o}var cc=ic(),lc=mc();function Je(o){return cc[o]}function vn(o){let t=Je(o);return t>=0?t/15:0}function je(o){return lc[o]}function Pn(o){let t=je(o);return t>=0?t/7:0}function pc(){let o=new Array(ht),t=0;for(let e=0;e<=(Eo-1)*2;e+=1){let n=Math.max(0,e-(Eo-1)),r=Math.min(Eo-1,e);if(e%2===0)for(let a=r;a>=n;a-=1){let i=e-a;o[U(a,i)]=t,t+=1}else for(let a=n;a<=r;a+=1){let i=e-a;o[U(a,i)]=t,t+=1}}return o}var Cn=pc();function bn(o){return Cn[o]}function Dn(o){return Cn[o]/(ht-1)}function dc(){let o=new Array(ht),t=[{col:0,dir:"up"},{col:2,dir:"down"},{col:1,dir:"up"},{col:3,dir:"down"},{col:2,dir:"up"},{col:4,dir:"down"}],e=0;for(let n of t)if(n.dir==="up")for(let r=Eo-1;r>=0;r-=1)o[U(r,n.col)]=e,e+=1;else for(let r=0;r<Eo;r+=1)o[U(r,n.col)]=e,e+=1;return o}var uc=dc(),p0=Math.max(...uc);var xc=new Set(["0,0","0,4","4,0","4,4"]);function io(o,t){return!xc.has(`${o},${t}`)}function v(o){return`${o}px`}function j(o){return Math.round(o*1e6)/1e6}var le=.08,pe=.34,de=.94;function ue(o,t,e){return o+(t-o)*e}function xe(o,t,e){let n=e-t;return Math.abs(n)<Number.EPSILON?0:Math.min(1,Math.max(0,(o-t)/n))}function Ze(o){if(!(o==null||!Number.isFinite(o)))return Math.min(1,Math.max(0,o))}function Z(o,t,e,n){if(!Number.isFinite(o))return o;let r=t!==void 0||e!==void 0||n!==void 0,a=Math.min(1,Math.max(0,o));if(!r)return a;let i=Ze(t)??le,c=Ze(e)??pe,s=Ze(n)??de;if(a<=le){let p=xe(a,0,le);return Math.min(1,Math.max(0,ue(0,i,p)))}if(a<=pe){let p=xe(a,le,pe);return Math.min(1,Math.max(0,ue(i,c,p)))}if(a<=de){let p=xe(a,pe,de);return Math.min(1,Math.max(0,ue(c,s,p)))}let l=xe(a,de,1);return Math.min(1,Math.max(0,ue(s,1,l)))}var Qe=.6;function fc(o){return Math.max(0,Math.min(1,(o-Qe)/(1-Qe)))}function hc(o){return o>=Qe}function ze(o){return o==null||!Number.isFinite(o)?0:Math.min(1,Math.max(0,o))}function V(o,t){return o||ze(t)>0}function _o(o){return ze(o)>0?"dmx-bloom-halo":!1}function K(o,t,e,n,r,a,i){let c=ze(n);if(!o)return{level:0,bloomDot:!1};let s=Z(t,r,a,i);return{level:e?fc(s):0,bloomDot:c>0||e&&hc(s)}}function _c(o,t,e){let n=Po;if(e!=null){let a=Math.max(0,e),i=t*n+a*(n-1);return{gap:a,matrixSpan:i}}return{gap:Math.max(1,Math.floor((o-t*n)/(n-1))),matrixSpan:o}}function An(o){let t=o?.boxSize;if(!(t!=null&&t>0&&Number.isFinite(t)))return{outerDim:0,useWrapper:!1};let n=o?.minSize;return n!=null&&n>0&&Number.isFinite(n)?{outerDim:Math.max(t,n),useWrapper:!0}:{outerDim:t,useWrapper:!0}}function Tt(o){if(o!=null&&Number.isFinite(o))return Math.min(1,Math.max(0,o))}function F({size:o=24,dotSize:t=3,color:e="currentColor",colorPreset:n,speed:r=1,ariaLabel:a="Loading",className:i,pattern:c="diamond",dotShape:s="circle",muted:l=!1,bloom:p=!1,halo:m=0,dotClassName:M,phase:f,reducedMotion:x=!1,onMouseEnter:y,onMouseLeave:_,animationResolver:d,opacityBase:u,opacityMid:C,opacityPeak:R,cellPadding:A,boxSize:w,minSize:O}){let S=new Set(yo(c)),L=1/(r>0?r:1),{gap:W,matrixSpan:Y}=_c(o,t,A),{outerDim:q,useWrapper:g}=An({boxSize:w,minSize:O}),B=g&&Y>0?q/Y:1,T=Math.floor(Po/2),P=Tt(u),k=Tt(C),E=Tt(R),I=t+W,{resolvedColor:X,dotFill:J}=Q(e,n),so={width:Y,height:Y,"--dmx-speed":L,"--dmx-dot-size":`${t}px`,"--dmx-halo-level":m,"--dmx-dot-fill":J,color:X,...P!==void 0&&{"--dmx-opacity-base":P},...k!==void 0&&{"--dmx-opacity-mid":k},...E!==void 0&&{"--dmx-opacity-peak":E},...g?{transform:`scale(${B})`,transformOrigin:"center center"}:{minWidth:O,minHeight:O}},eo=Array.from({length:Po*Po}).map((uo,ro)=>{let{row:z,col:to}=Qo(ro),lo=S.has(ro),oo=oc(ro),no=tc(ro),mo=ec(ro),ho=rc(ro),Jo=(to-T)*I,Le=(z-T)*I,Ht=d?d({index:ro,row:z,col:to,distanceFromCenter:oo,angleFromCenter:no,radiusNormalized:mo,manhattanDistance:ho,phase:f,isActive:lo,reducedMotion:x}):{},wt=Ht.style?{...Ht.style}:void 0,kt=!1,Io=wt;if(lo){let Yt=Io?.opacity;if(Io!=null&&typeof Yt=="number"){let it=Z(Yt,P,k,E);Io={...Io,opacity:it};let xt=K(!0,Yt,p,m,P,k,E);Io["--dmx-bloom-level"]=xt.level,kt=xt.bloomDot}else{let it=K(!0,0,p,m,P,k,E);it.level>0&&(Io={...Io??{},"--dmx-bloom-level":it.level}),kt=it.bloomDot}}let jo={width:t,height:t,"--dmx-distance":oo,"--dmx-row":z,"--dmx-col":to,"--dmx-x":`${Jo}px`,"--dmx-y":`${Le}px`,"--dmx-angle":no,"--dmx-radius":mo,"--dmx-manhattan":ho,...Io,...lo?{}:{opacity:0,visibility:"hidden",pointerEvents:"none",animation:"none"}};return h("span",{"aria-hidden":"true",className:H("dmx-dot",!lo&&"dmx-inactive",kt&&"dmx-bloom-dot",M,Ht.className),style:jo},ro)}),co=h("div",{className:H("dmx-root",`dmx-dot-shape-${s}`,l&&"dmx-muted",V(p,m)&&"dmx-bloom",_o(m),!g&&i),style:so,children:h("div",{className:"dmx-grid",style:{gap:W},children:eo})});return g?h("div",{role:"status","aria-live":"polite","aria-label":a,className:i,style:{display:"inline-flex",alignItems:"center",justifyContent:"center",width:q,height:q,minWidth:O,minHeight:O,overflow:"hidden"},onMouseEnter:y,onMouseLeave:_,children:co}):h("div",{role:"status","aria-live":"polite","aria-label":a,className:H("dmx-root",`dmx-dot-shape-${s}`,l&&"dmx-muted",V(p,m)&&"dmx-bloom",_o(m),i),style:so,onMouseEnter:y,onMouseLeave:_,children:h("div",{className:"dmx-grid",style:{gap:W},children:eo})})}var fo=3,Do=Math.floor(fo/2),dn=Array.from({length:fo},(o,t)=>t),Mc=Math.hypot(Do,Do),Pt=dn.flatMap(o=>dn.map(t=>po(o,t))),yc=Pt.filter(o=>{let{row:t,col:e}=To(o);return t===0||t===fo-1||e===0||e===fo-1}),vc=Pt.filter(o=>{let{row:t,col:e}=To(o);return Math.abs(t-Do)+Math.abs(e-Do)<=1}),Pc=Pt.filter(o=>{let{row:t,col:e}=To(o);return t===Do||e===Do}),Cc=Pt.filter(o=>{let{row:t,col:e}=To(o);return Math.round(Math.hypot(t-Do,e-Do))===1}),bc=Pt.filter(o=>{let{row:t,col:e}=To(o),n=e-Do,r=t-Do,a=Math.atan2(r,n),i=Math.hypot(n,r);return Math.abs(Math.sin(3*a))>.55&&i>=.75}),Dc={diamond:vc,full:Pt,outline:yc,rose:bc,cross:Pc,rings:Cc};function Ac(o="full"){return Dc[o]}function po(o,t){return o*fo+t}function To(o){return{row:Math.floor(o/fo),col:o%fo}}function Ec(o){let{row:t,col:e}=To(o);return Math.hypot(t-Do,e-Do)}function Tc(o){let{row:t,col:e}=To(o);return Math.abs(t-Do)+Math.abs(e-Do)}var St=(fo-1)*2;function Ic(o){let{row:t,col:e}=To(o);return(t+(fo-1-e))/St}function Sc(o){let{row:t,col:e}=To(o);return(t+e)/St}function Rc(o){let{row:t,col:e}=To(o);return(St-t-e)/St}function Oc(o){let{row:t,col:e}=To(o);return(St-t-(fo-1-e))/St}var gc={"tr-bl":Ic,"tl-br":Sc,"br-tl":Rc,"bl-tr":Oc};function Nc(o,t){return gc[t](o)}function Lc(){let o=fo,t=o*o,e=new Array(t),n=0,r=o-1,a=0,i=o-1,c=0;for(;n<=r&&a<=i;){for(let s=a;s<=i;s+=1)e[po(n,s)]=c,c+=1;for(let s=n+1;s<=r;s+=1)e[po(s,i)]=c,c+=1;if(n<r)for(let s=i-1;s>=a;s-=1)e[po(r,s)]=c,c+=1;if(a<i)for(let s=r-1;s>n;s-=1)e[po(s,a)]=c,c+=1;n+=1,r-=1,a+=1,i-=1}return e}var En=Lc();function Tn(o){return En[o]/(fo*fo-1)}function In(o){return En[o]}function Bc(){let o=new Array(fo*fo).fill(-1);return[[0,0],[0,1],[0,2],[1,2],[2,2],[2,1],[2,0],[1,0]].forEach(([e,n],r)=>{o[po(e,n)]=r}),o}var Sn=Bc();function fe(o){return Sn[o]}function Rn(o){let t=Sn[o];return t<0?0:t/7}function he(o,t){let e=Math.floor(fo/2);return o===e&&t===e}function On(o){return o/(fo-1)}function gn(o){return o/(fo-1)}function Nn(o){return(fo-1-o)/(fo-1)}function So(o,t=.06,e=.38,n=.88){let r=Math.min(1,Math.max(0,o));return r<=.5?t+r/.5*(e-t):e+(r-.5)/.5*(n-e)}function Hc(o,t,e){let n=fo;if(e!=null){let a=Math.max(0,e),i=t*n+a*(n-1);return{gap:a,matrixSpan:i}}return{gap:Math.max(0,Math.floor((o-t*n)/(n-1))),matrixSpan:o}}function ct({size:o=24,dotSize:t=3,color:e="currentColor",colorPreset:n,speed:r=1,ariaLabel:a="Loading",className:i,pattern:c="full",dotShape:s="circle",muted:l=!1,bloom:p=!1,halo:m=0,dotClassName:M,phase:f,reducedMotion:x=!1,onMouseEnter:y,onMouseLeave:_,animationResolver:d,opacityBase:u=.06,opacityMid:C,opacityPeak:R,cellPadding:A=1,boxSize:w,minSize:O}){let S=new Set(Ac(c)),L=1/(r>0?r:1),{gap:W,matrixSpan:Y}=Hc(o,t,A),{outerDim:q,useWrapper:g}=An({boxSize:w,minSize:O}),B=g&&Y>0?q/Y:1,T=Do,P=Tt(u),k=Tt(C),E=Tt(R),I=t+W,{resolvedColor:X,dotFill:J}=Q(e,n),so={width:Y,height:Y,"--dmx-speed":L,"--dmx-dot-size":`${t}px`,"--dmx-halo-level":m,"--dmx-dot-fill":J,color:X,...P!==void 0&&{"--dmx-opacity-base":P},...k!==void 0&&{"--dmx-opacity-mid":k},...E!==void 0&&{"--dmx-opacity-peak":E},...g?{transform:`scale(${B})`,transformOrigin:"center center"}:{minWidth:O,minHeight:O}},eo={gap:W,gridTemplateColumns:`repeat(${fo}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${fo}, minmax(0, 1fr))`},co=Array.from({length:fo*fo}).map((ro,z)=>{let{row:to,col:lo}=To(z),oo=S.has(z),no=Ec(z),mo=Math.atan2(to-T,lo-T),ho=Math.hypot(to-T,lo-T)/Mc,Jo=Tc(z),Le=(lo-T)*I,Ht=(to-T)*I,wt=d?d({index:z,row:to,col:lo,distanceFromCenter:no,angleFromCenter:mo,radiusNormalized:ho,manhattanDistance:Jo,phase:f,isActive:oo,reducedMotion:x}):{},kt=wt.style?{...wt.style}:void 0,Io=!1,jo=kt;if(oo){let it=jo?.opacity;if(jo!=null&&typeof it=="number"){let xt=Z(it,P,k,E);jo={...jo,opacity:xt};let Lr=K(!0,it,p,m,P,k,E);jo["--dmx-bloom-level"]=Lr.level,Io=Lr.bloomDot}else{let xt=K(!0,0,p,m,P,k,E);xt.level>0&&(jo={...jo??{},"--dmx-bloom-level":xt.level}),Io=xt.bloomDot}}let Yt={width:t,height:t,"--dmx-distance":no,"--dmx-row":to,"--dmx-col":lo,"--dmx-x":`${Le}px`,"--dmx-y":`${Ht}px`,"--dmx-angle":mo,"--dmx-radius":ho,"--dmx-manhattan":Jo,...jo,...oo?{}:{opacity:0,visibility:"hidden",pointerEvents:"none",animation:"none"}};return h("span",{"aria-hidden":"true",className:H("dmx-dot",!oo&&"dmx-inactive",Io&&"dmx-bloom-dot",M,wt.className),style:Yt},z)}),uo=h("div",{className:H("dmx-root","dmx-matrix-3",`dmx-dot-shape-${s}`,l&&"dmx-muted",V(p,m)&&"dmx-bloom",_o(m),!g&&i),style:so,children:h("div",{className:"dmx-grid",style:eo,children:co})});return g?h("div",{role:"status","aria-live":"polite","aria-label":a,className:i,style:{display:"inline-flex",alignItems:"center",justifyContent:"center",width:q,height:q,minWidth:O,minHeight:O,overflow:"hidden"},onMouseEnter:y,onMouseLeave:_,children:uo}):h("div",{role:"status","aria-live":"polite","aria-label":a,className:H("dmx-root","dmx-matrix-3",`dmx-dot-shape-${s}`,l&&"dmx-muted",V(p,m)&&"dmx-bloom",_o(m),i),style:so,onMouseEnter:y,onMouseLeave:_,children:h("div",{className:"dmx-grid",style:eo,children:co})})}function wc(o){return({isActive:t,index:e,reducedMotion:n,phase:r})=>{if(!t)return{className:"dmx-inactive"};let a=Nc(e,o),i={"--dmx-path":a};return n||r==="idle"?{style:{...i,opacity:a*.88}}:{className:"dmx-path-3",style:i}}}function _t(o,t){let e=wc(t);function n({pattern:r="full",animated:a=!0,hoverAnimated:i=!1,speed:c=1.15,...s}){let l=b(),{phase:p,onMouseEnter:m,onMouseLeave:M}=D({animated:!!(a&&!l),hoverAnimated:!!(i&&!l),speed:c});return h(ct,{...s,speed:c,pattern:r,animated:a,phase:p,onMouseEnter:m,onMouseLeave:M,reducedMotion:l,animationResolver:e})}return n.displayName=o,n}function bo(o,t,e=1.15){function n({pattern:r="full",dotShape:a="circle",animated:i=!0,hoverAnimated:c=!1,speed:s=e,...l}){let p=b(),{phase:m,onMouseEnter:M,onMouseLeave:f}=D({animated:!!(i&&!p),hoverAnimated:!!(c&&!p),speed:s});return h(ct,{...l,speed:s,pattern:r,dotShape:a,animated:i,phase:m,onMouseEnter:M,onMouseLeave:f,reducedMotion:p,animationResolver:t})}return n.displayName=o,n}var un=.09,kc=.88,Yc=180,It=4,Gc=Yc*It;function Wc(o){let t=Math.min(1,Math.max(0,o));return t*t*(3-2*t)}function xn(o,t){let e=(t%It+It)%It;if(e===0)return o;let n=[...o];for(let r=0;r<e;r+=1){let a=new Array(9).fill(0);for(let i=0;i<9;i+=1){let c=Math.floor(i/3),l=i%3,p=2-c;a[l*3+p]=n[i]}n=a}return n}function fn(o,t,e,n){let r=(o[e]??0)*(1-n)+(t[e]??0)*n;return un+r*(kc-un)}function zo(o,t,e=1){function n({speed:r=e,pattern:a="full",dotShape:i="circle",animated:c=!0,hoverAnimated:s=!1,...l}){let p=b(),{phase:m,onMouseEnter:M,onMouseLeave:f}=D({animated:!!(c&&!p),hoverAnimated:!!(s&&!p),speed:r}),x=G({active:!p&&m!=="idle",cycleMsBase:Gc,speed:r}),y=$(()=>{let _=x*It,d=Math.floor(_)%It,u=Wc(_-Math.floor(_)),C=xn(t,d),R=xn(t,d+1);return({isActive:A,index:w,reducedMotion:O,phase:S})=>A?O||S==="idle"?{style:{opacity:fn(t,t,w,0)}}:{style:{opacity:fn(C,R,w,u)}}:{className:"dmx-inactive"}},[x]);return h(ct,{...l,speed:r,pattern:a,dotShape:i,animated:c,phase:m,onMouseEnter:M,onMouseLeave:f,reducedMotion:p,animationResolver:y})}return n.displayName=o,n}var Ln=Pt.map(o=>{let{row:t,col:e}=To(o);return t*fo+(t%2===0?e:fo-1-e)});function Bn(o){return Ln[o]}function Hn(o){return Ln[o]/(fo*fo-1)}var Fc=({isActive:o,index:t,row:e,col:n,reducedMotion:r,phase:a})=>{if(!o)return{className:"dmx-inactive"};let i=hn(t),s=(e+(4-n))%2,l={"--dmx-path":i,"--dmx-diagonal-parity":s};return r||a==="idle"?{style:{...l,opacity:s===0?.88:.14}}:{className:"dmx-diagonal-alt-sweep",style:l}};function wn({speed:o=1.1,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o});return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:Fc})}var kn=[1,.82,.68,.54,.42,.31,.22,.14],Yn=.08;function $c(){let o=[],t=(e,n)=>o.push(U(e,n));for(let e=4;e>=0;e-=1)t(e,0);t(0,1),t(0,2);for(let e=1;e<=4;e+=1)t(e,2);t(4,1);for(let e=3;e>=0;e-=1)t(e,1);t(0,2),t(0,3);for(let e=1;e<=4;e+=1)t(e,3);t(4,2);for(let e=3;e>=0;e-=1)t(e,2);t(0,3),t(0,4);for(let e=1;e<=4;e+=1)t(e,4);return o}function Gn({speed:o=1.15,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o}),l=$(()=>$c(),[]),p=l.length,m=ao({active:!a&&i!=="idle"&&p>0,cycleMsBase:1500,steps:p,speed:o}),M=$(()=>{let x=new Map;for(let y=0;y<p;y+=1){let _=l[y],d=x.get(_)??[];d.push(y),x.set(_,d)}return x},[l,p]),f=$(()=>({isActive:x,index:y})=>{if(!x)return{className:"dmx-inactive"};if(p<=0)return{style:{opacity:Yn}};let _=M.get(y)??[],d=Yn;for(let u of _){let C=(m-u+p)%p;C>=0&&C<kn.length&&(d=Math.max(d,kn[C]))}return{style:{opacity:d}}},[m,p,M]);return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:f})}var Xc=({isActive:o,index:t,reducedMotion:e,phase:n})=>{if(!o)return{className:"dmx-inactive"};let r=yn(t),a=Mn(t),i={"--dmx-spiral-order":r};return e||n==="idle"?{style:{...i,opacity:.16+a*.78}}:{className:"dmx-spiral-snake",style:i}};function Wn({speed:o=1.35,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o});return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:Xc})}var Uc=({isActive:o,index:t,row:e,col:n,reducedMotion:r,phase:a})=>{if(!o)return{className:"dmx-inactive"};if(e===2&&n===2)return{className:"dmx-inactive"};let c=Je(t);if(c>=0){let m=vn(t),M={"--dmx-outer-order":c};return r||a==="idle"?{style:{...M,opacity:.2+m*.72}}:{className:"dmx-outer-snake",style:M}}let s=je(t),l=Pn(t),p={"--dmx-middle-order":s};return r||a==="idle"?{style:{...p,opacity:.2+l*.72}}:{className:"dmx-middle-snake",style:p}};function Fn({speed:o=1.35,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o});return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:Uc})}var qc=({isActive:o,index:t,reducedMotion:e,phase:n})=>{if(!o)return{className:"dmx-inactive"};let r=bn(t),a=Dn(t),i={"--dmx-diagonal-snake-order":r};return e||n==="idle"?{style:{...i,opacity:.16+a*.78}}:{className:"dmx-diagonal-snake",style:i}};function $n({speed:o=1.35,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o});return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:qc})}var Xn=5;function Un({speed:o=2.2,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o}),l=$(()=>({isActive:p,row:m,col:M,phase:f})=>{if(!p)return{className:"dmx-inactive"};let y=M%2===0?Xn-1-m:m;return a||f==="idle"?{style:{opacity:.22+y/(Xn-1)*.66}}:{className:"dmx-square6-col-snake",style:{"--dmx-col-pos":y}}},[a]);return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:l})}var Vc=.08,Kc=.42,Zc=1,Qc=.88,Jc=10,jc=["....................ooooo","...............oooooooooo","..........ooooooooooooooo",".....oooooooooooooooooooo","ooooooooooooooooooooooooo","ccccccccccccccccccccccccc",".........................","ccccccccccccccccccccccccc",".........................","........................."],or=[0,1,2,3,4,4,5,6,7,8,9];function zc(o,t,e){return o[U(t,e)]??"."}function qn({speed:o=1.35,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o}),l=or.length,p=ao({active:!a&&i!=="idle"&&l>0,cycleMsBase:1900,steps:l,speed:o,idleStep:Math.min(Jc,l-1)}),m=or[p]??or[0]??0,M=$(()=>({isActive:f,row:x,col:y})=>{if(!f)return{className:"dmx-inactive"};let _=zc(jc[m],x,y);return _==="x"?{style:{opacity:Zc}}:_==="o"?{style:{opacity:Kc}}:_==="c"?{style:{opacity:Qc}}:{style:{opacity:Vc}}},[m]);return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:M})}var Mt=Po,ol=Po,Ot=Mt+ol-1,tr=4,tl=[.38,1,.38,1],el=Ot,Vn=Ot+1+tr+el+1,Kn=.08,rl=.52,nl=1;function al(o,t){return Math.max(0,Math.min(Mt,t-o))}function sl(o,t){return Math.max(0,Math.min(Mt,Mt-Math.max(0,t-o)))}function Zn({speed:o=1.4,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o}),l=ao({active:!a&&i!=="idle"&&Vn>0,cycleMsBase:2e3,steps:Vn,speed:o}),p=$(()=>({isActive:m,row:M,col:f,phase:x})=>{if(!m)return{className:"dmx-inactive"};if(a||x==="idle")return{style:{opacity:Kn}};let y=0,_=null;if(l<=Ot)y=al(f,l);else if(l<Ot+1+tr)y=Mt,_=tl[l-(Ot+1)]??1;else{let A=l-(Ot+1+tr);y=sl(f,A)}let d=Mt-1,u=Mt-y;return y>0&&M>=u&&M<=d?_!==null?{style:{opacity:_}}:{style:{opacity:M===u&&y>0&&y<Mt?nl:rl}}:{style:{opacity:Kn}}},[a,l]);return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:p})}var jn=1,il=2,zn=4,oa=8,ta=16,ml=32,cl=jn|zn|ta,er=.08,ll=.26,Qn=.12,Ct=1,pl=0,dl=3;function Jn(o,t,e){if(o<Ct||o>Ct+2)return null;let n=o-Ct;return t===e?jn<<n:t===e+1?oa<<n:null}function ul(o,t){let e=Jn(o,t,pl);if(e!==null)return{bit:e};let n=Jn(o,t,dl);return n!==null?{bit:n}:null}function ea({speed:o=1.5,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o}),l=$(()=>({isActive:p,row:m,col:M,phase:f})=>{if(!p)return{className:"dmx-inactive"};let x=ul(m,M);if(a||f==="idle")return x?{style:{opacity:(cl&x.bit)!==0?ll:er}}:m>=Ct&&m<=Ct+2&&M===2?{style:{opacity:Qn}}:{style:{opacity:er}};if(m>=Ct&&m<=Ct+2&&M===2)return{style:{opacity:Qn}};if(!x)return{style:{opacity:er}};let y="dmx-square9-d1";return x.bit===il?y="dmx-square9-d2":x.bit===zn?y="dmx-square9-d3":x.bit===oa?y="dmx-square9-d4":x.bit===ta?y="dmx-square9-d5":x.bit===ml&&(y="dmx-square9-d6"),{className:`dmx-square9-bit ${y}`}},[a]);return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:l})}var rr=Po,_e=.08,ra=1,xl=.72,fl=.07;function na({speed:o=2.5,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o}),l=ao({active:!a&&i!=="idle",cycleMsBase:1500,steps:rr,speed:o}),p=$(()=>({isActive:m,row:M,col:f,phase:x})=>{if(!m)return{className:"dmx-inactive"};if(a||x==="idle"){let C=(rr-1-M)/Math.max(1,rr-1);return{style:{opacity:_e+C*.38}}}let y=1+fl*Math.sin(f*1.72+l*.61);if(M>l)return{style:{opacity:_e}};let _=l-M,d=Math.exp(-_*xl),u=_e+(ra-_e)*d*y;return{style:{opacity:Math.min(ra,u)}}},[a,l]);return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:p})}var hl=({isActive:o,manhattanDistance:t,reducedMotion:e,phase:n})=>{if(!o)return{className:"dmx-inactive"};let r=Math.max(0,Math.min(4,t)),a={"--dmx-ripple-ring":r,"--dmx-ripple-parity":r%2};return e||n==="idle"?{style:{...a,opacity:.2+(1-r/4)*.72}}:{className:"dmx-ripple-echo",style:a}};function aa({speed:o=1.25,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o});return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:hl})}var _l=1,Ml=1,sa=6,yl=({isActive:o,row:t,col:e,reducedMotion:n,phase:r})=>{if(!o)return{className:"dmx-inactive"};let a=Math.max(0,Math.min(sa,Math.abs(t-_l)+Math.abs(e-Ml))),i={"--dmx-center-ripple-ring":a};return n||r==="idle"?{style:{...i,opacity:.2+(1-a/sa)*.75}}:{className:"dmx-center-origin-ripple",style:i}};function ia({speed:o=1.35,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o});return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:yl})}var vl=.08,Pl=.56,Cl=1,ma=["..x....x....o............","....x...x...o............","............oxx..........","............o.....x.....x","............o....x....x..","............o...x...x....","..........xxo............","x.....x.....o............"],ca=[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7];function bl(o,t,e){return o[U(t,e)]??"."}function la({speed:o=1.85,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o}),l=ca.length,p=ao({active:!a&&i!=="idle"&&l>0,cycleMsBase:1550,steps:l,speed:o}),m=$(()=>{let M=ca[p]??0,f=ma[M]??ma[0];return({isActive:x,row:y,col:_})=>{if(!x)return{className:"dmx-inactive"};let d=bl(f,y,_);return d==="x"?{style:{opacity:Cl}}:d==="o"?{style:{opacity:Pl}}:{style:{opacity:vl}}}},[p]);return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:m})}var Dl=.08,Al=.52,El=1,nr="opacity 180ms cubic-bezier(0.4, 0, 0.2, 1)",pa=["x...x.x.x...o...x.x.x...x","..x...oxo.xooox.oxo...x..",".x.x.x.o.x..o..x.o.x.x.x.","x.x.x.o.o.x.o.x.o.o.x.x.x"],da=[0,1,2,3,2,1];function Tl(o,t,e){return o[U(t,e)]??"."}function ua({speed:o=1.25,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o}),l=da.length,p=ao({active:!a&&i!=="idle"&&l>0,cycleMsBase:1700,steps:l,speed:o}),m=$(()=>{let M=da[p]??0,f=pa[M]??pa[0];return({isActive:x,row:y,col:_})=>{if(!x)return{className:"dmx-inactive"};let d=Tl(f,y,_);return d==="x"?{style:{opacity:El,transition:nr}}:d==="o"?{style:{opacity:Al,transition:nr}}:{style:{opacity:Dl,transition:nr}}}},[p]);return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:m})}var Il=.08,Sl=1,Rl=.58,Ol=.24,gl=2;function xa({speed:o=1.25,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o}),l=G({active:!a&&i!=="idle",cycleMsBase:1600,speed:o}),p=$(()=>({isActive:m,row:M,col:f,phase:x})=>{if(!m)return{className:"dmx-inactive"};let _=(a||x==="idle"?0:l)*gl*2*Math.PI+M*1.24,d=Math.round(1+Math.sin(_)),u=4-d,C=Math.cos(_*2)>.82;return f===d||f===u?{style:{opacity:Sl}}:C&&f>d&&f<u?{style:{opacity:Rl}}:Math.abs(f-d)===1||Math.abs(f-u)===1?{style:{opacity:Ol}}:{style:{opacity:Il}}},[a,l]);return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:p})}var Nl=.08,Ll=1,Bl=.58,Hl=.24,fa=20,wl=Math.PI*2/(fa-1);function ha({speed:o=2.5,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o}),l=G({active:!a&&i!=="idle",cycleMsBase:1400,speed:o}),p=$(()=>({isActive:m,row:M,col:f,phase:x})=>{if(!m)return{className:"dmx-inactive"};let _=(a||x==="idle"?0:l*fa)*wl+M*1.24,d=Math.round(1.5+.5*Math.sin(_)),u=4-d,C=Math.cos(_*2)>.82;return f===d||f===u?{style:{opacity:Ll}}:C&&f>d&&f<u?{style:{opacity:Bl}}:Math.abs(f-d)===1||Math.abs(f-u)===1?{style:{opacity:Hl}}:{style:{opacity:Nl}}},[a,l]);return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:p})}var kl=.08,Yl=1,Gl=.24,_a=20,Wl=Math.PI*2/(_a-1);function Ma({speed:o=2.5,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o}),l=G({active:!a&&i!=="idle",cycleMsBase:1600,speed:o}),p=$(()=>({isActive:m,row:M,col:f,phase:x})=>{if(!m)return{className:"dmx-inactive"};let _=(a||x==="idle"?0:l*_a)*Wl+M*1.24,d=Math.round(2+2*Math.sin(_));return f===d?{style:{opacity:Yl}}:Math.abs(f-d)===1?{style:{opacity:Gl}}:{style:{opacity:kl}}},[a,l]);return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:p})}var Fl=.08,$l=.94,Xl=1,Ul=24,ar=5;function ql(o){return Math.max(1,Math.min(ar,Math.round(o)))}function ya({speed:o=1.35,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o}),l=G({active:!a&&i!=="idle",cycleMsBase:1750,speed:o}),p=$(()=>({isActive:m,row:M,col:f,phase:x})=>{if(!m)return{className:"dmx-inactive"};let _=(a||x==="idle"?0:l*Ul)*.52+f*1.15,d=ql(1+(Math.sin(_)+1)/2*(ar-1)),u=ar-d;return M>u?{style:{opacity:$l}}:M===u?{style:{opacity:Xl}}:{style:{opacity:Fl}}},[a,l]);return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:p})}var Vt=48,va=.08,Vl=.32,Kl=.62,Pa=1,Zl=.2,Ql=Array.from({length:96},(o,t)=>{let e=t/96*Math.PI*2;return{x:Math.sin(e),y:.58*Math.sin(2*e)}});function Jl(o,t){return{x:(t-2)/2,y:(2-o)/2}}function Me(o){let t=o%Vt/Vt*Math.PI*2;return{x:Math.sin(t),y:.58*Math.sin(2*t)}}function Ca(o,t){let e=o.x-t.x,n=o.y-t.y;return e*e+n*n}function jl(o){let t=Number.POSITIVE_INFINITY;for(let e of Ql)t=Math.min(t,Ca(o,e));return t}function ye(o,t){let e=Ca(o,t);return Math.exp(-e/.19)}function ba({speed:o=1.45,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o}),l=ao({active:!a&&i!=="idle",cycleMsBase:1700,steps:Vt,speed:o}),p=$(()=>({isActive:m,row:M,col:f,phase:x})=>{if(!m)return{className:"dmx-inactive"};let y=Jl(M,f);if(a||x==="idle"){let S=Math.exp(-jl(y)/.2),N=Math.exp(-(y.x*y.x+y.y*y.y)/.06);return{style:{opacity:Math.min(Pa,va+S*Zl+N*.18)}}}let _=Me(l),d=Me(l+Vt/2),u=Me(l-4),C=Me(l+Vt/2-4),R=Math.max(ye(y,_),ye(y,d)),A=Math.max(ye(y,u),ye(y,C)),w=Math.exp(-(y.x*y.x+y.y*y.y)/.05)*(.45+.55*R),O=va+Vl*A+Kl*R+.16*w;return{style:{opacity:Math.min(Pa,O)}}},[a,l]);return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:p})}var Ea=[U(0,0),U(0,1),U(0,2),U(0,3),U(0,4),U(1,4),U(2,4),U(3,4),U(4,4),U(4,3),U(4,2),U(4,1),U(4,0),U(3,0),U(2,0),U(1,0)],bt=Ea.length,zl=[1,.82,.64,.46,.3,.18],op=[.38,.3,.22,.14],Da=.08,tp=.52,ep=.55,rp=.48,np=new Map([[0,U(1,1)],[4,U(1,3)],[8,U(3,3)],[12,U(3,1)]]);function ap(o){return Ea.indexOf(o)}function Aa(o,t){return o<0||o>=t.length?0:t[o]}function Ta({speed:o=1.45,pattern:t="full",animated:e=!0,hoverAnimated:n=!1,...r}){let a=b(),{phase:i,onMouseEnter:c,onMouseLeave:s}=D({animated:!!(e&&!a),hoverAnimated:!!(n&&!a),speed:o}),l=ao({active:!a&&i!=="idle",cycleMsBase:1600,steps:bt,speed:o}),p=$(()=>({isActive:m,index:M,phase:f})=>{if(!m)return{className:"dmx-inactive"};let x=ap(M),y=(l+Math.floor(bt/2))%bt;if(a||f==="idle")return x>=0?{style:{opacity:rp}}:M===U(2,2)?{style:{opacity:.22}}:{style:{opacity:Da}};let _=Da;if(x>=0){let C=(l-x+bt)%bt,R=(y-x+bt)%bt;_=Math.max(_,Aa(C,zl),Aa(R,op))}np.get(l)===M&&(_=Math.max(_,tp));let u=U(2,2);return M===u&&l%4===0&&(_=Math.max(_,ep)),{style:{opacity:Math.min(1,_)}}},[l,a]);return h(F,{...r,size:r.size??36,dotSize:r.dotSize??5,speed:o,pattern:t,animated:e,phase:i,onMouseEnter:c,onMouseLeave:s,reducedMotion:a,animationResolver:p})}var sp=.08,ip=1,mp=.24,Ia=20,cp=Math.PI*2/(Ia-1);function Sa({speed:o=2.5,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=G({active:!r&&a!=="idle",cycleMsBase:1700,speed:o}),l=$(()=>({row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let f=r||M==="idle"?0:s*Ia,x=p+m,y=f*cp+x*.82,_=Math.round(2*Math.sin(y)),d=m-p,u=Math.abs(d-_);return u===0?{style:{opacity:ip}}:u===1?{style:{opacity:mp}}:{style:{opacity:sp}}},[r,s]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var Ra=[U(0,1),U(0,2),U(0,3),U(1,4),U(2,4),U(3,4),U(4,3),U(4,2),U(4,1),U(3,0),U(2,0),U(1,0)],lp=Ra.length,pp=.08;function Oa({speed:o=1.8,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=({index:l,row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let f=Ra.indexOf(l);return f===-1?{style:{opacity:p===2&&m===2?.18:pp}}:r||M==="idle"?{style:{opacity:.28+f/(lp-1)*.58}}:{className:"dmx-circular2-ring",style:{"--dmx-ring-order":f}}};return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:s})}var ga=24,Na=.08,dp=.2,up=.16,La=[1,.78,.56,.36,.22],xp=.72,Ba=[U(0,1),U(0,2),U(0,3),U(1,4),U(2,4),U(3,4),U(4,3),U(4,2),U(4,1),U(3,0),U(2,0),U(1,0)],lt=Ba.length;function Ha({speed:o=1.6,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=ao({active:!r&&a!=="idle",cycleMsBase:1650,steps:ga,speed:o,idleStep:6}),l=$(()=>({index:p,row:m,col:M,phase:f})=>{if(!io(m,M))return{className:"dmx-inactive"};let x=Ba.indexOf(p),y=m===2&&M===2;if(x===-1)return{style:{opacity:y?up:Na}};if(r||f==="idle")return{style:{opacity:dp+x/(lt-1)*.56}};let _=Math.floor(s/ga*lt)%lt,d=(_+Math.floor(lt/2))%lt,u=Na;for(let C=0;C<La.length;C+=1){let R=La[C]??0,A=(_-C+lt)%lt,w=(d-C+lt)%lt;x===A&&(u=Math.max(u,R)),x===w&&(u=Math.max(u,R*xp))}return{style:{opacity:Math.min(1,u)}}},[s,r]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var fp=.08,hp=.96,_p=.36,Mp=.22;function wa({speed:o=1.55,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=G({active:!r&&a!=="idle",cycleMsBase:1800,speed:o}),l=$(()=>({row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let f=p-2,x=m-2,y=Math.hypot(f,x),_=(r||M==="idle"?0:s)*Math.PI*2,d=Math.cos(_),u=Math.sin(_),C=x*d+f*u,R=Math.abs(x*u-f*d);return y<.5?{style:{opacity:.62}}:C>.3&&R<.55?{style:{opacity:hp}}:C>0&&R<1.15?{style:{opacity:_p}}:y>1.6&&y<2.3?{style:{opacity:Mp}}:{style:{opacity:fp}}},[r,s]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var yp=.08,vp=.94,Pp=.34;function ka({speed:o=1.7,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=G({active:!r&&a!=="idle",cycleMsBase:1650,speed:o}),l=$(()=>({row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let f=m-2,x=p-2,y=Math.hypot(f,x),_=Math.atan2(x,f),d=(r||M==="idle"?0:s)*Math.PI*2,u=Math.cos(_*4-d*2.2),C=Math.sin(y*2.1-d*1.25);return y<.6?{style:{opacity:.66}}:u>.48&&C>-.25?{style:{opacity:vp}}:u>.1?{style:{opacity:Pp}}:{style:{opacity:yp}}},[r,s]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var Cp=.08,bp=.96,Ya=.34;function Ga({speed:o=1.6,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=G({active:!r&&a!=="idle",cycleMsBase:1700,speed:o}),l=$(()=>({row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let f=m-2,x=p-2,y=r||M==="idle"?0:s*Math.PI*2,_=Math.atan2(x,f),d=Math.sqrt(f*f+x*x),u=(_-y*.95+Math.PI*4)%(Math.PI*2)/(Math.PI*2/3),C=u-Math.floor(u),R=Math.max(0,1-Math.abs(C-.5)*2),A=.5+.5*Math.cos(d*3.2+y*1.7),w=.74*R+.26*A,O=Cp;return w>.84?O=bp:w>.63?O=.62:w>.44&&(O=Ya),f===0&&x===0?{style:{opacity:Math.max(O,Ya)}}:{style:{opacity:O}}},[r,s]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var Wa=.08,Dp=.92;function Fa({speed:o=1.8,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=G({active:!r&&a!=="idle",cycleMsBase:1600,speed:o}),l=$(()=>({row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let f=m-2,x=p-2,y=r||M==="idle"?0:s*Math.PI*2,_=Math.sqrt(f*f+x*x),d=Math.atan2(x,f),u=.5+.5*Math.cos(5*d-y*1.7),C=.5+.5*Math.cos(_*3.3-y*1.2),R=.5+.5*Math.cos((f+x)*1.6+y*1.35),w=.68*Math.pow(u,2.2)+.22*C+.1*R;return{style:{opacity:Wa+(Dp-Wa)*w}}},[r,s]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var Ap=.08,Ep=.95,Tp=.44;function $a({speed:o=1.95,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=G({active:!r&&a!=="idle",cycleMsBase:1400,speed:o}),l=$(()=>({row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let f=m-2,x=p-2,y=Math.hypot(f,x),_=r||M==="idle"?0:Math.sin(s*Math.PI*2),d=r||M==="idle"?0:Math.sin(s*Math.PI*4),u=Math.max(0,_)+Math.max(0,d)*.55;return y<.55?{style:{opacity:Math.min(1,.35+u*Ep)}}:y<1.65?{style:{opacity:.16+u*Tp}}:{style:{opacity:Ap+u*.08}}},[r,s]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var sr=36,Ip=.07,Sp=.28,Rp=.96;function Xa({speed:o=5.55,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=ao({active:!r&&a!=="idle",cycleMsBase:1900,steps:sr,speed:o}),l=$(()=>({row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let f=m-2,x=p-2,y=Math.sqrt(f*f+x*x),_=Math.atan2(x,f),d=r||M==="idle"?0:s/sr*Math.PI*2,u=[0,Math.PI/2,Math.PI,-Math.PI/2],C=Math.floor(s/sr*u.length)%u.length,R=u[C],A=u[(C+2)%u.length],w=Math.acos(Math.cos(_-R)),O=Math.acos(Math.cos(_-A)),S=Math.max(0,1-w/.5),N=Math.max(0,1-O/.65),L=Math.round(y),W=Ip;return S>.8&&L>=2?W=Rp:S>.45&&L>=1?W=.62:N>.5&&L>=1&&(W=Sp),f===0&&x===0?{style:{opacity:Math.max(W,.24)}}:{style:{opacity:W}}},[r,s]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var Op=.06,gp=.2,Ua=.48,Np=.94;function Lp(o,t,e){let n=Math.abs(o-t);return Math.min(n,e-n)}function qa({speed:o=1.75,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=G({active:!r&&a!=="idle",cycleMsBase:1600,speed:o}),l=$(()=>({row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let f=m-2,x=p-2,y=Math.round(Math.sqrt(f*f+x*x)),_=r||M==="idle"?0:Math.floor(s*10),d=(p*3+m*5+y*2)%10,u=Lp(d,_,10),C=(p+m+_)%2===0,R=Op;return u===0?R=Np:u===1?R=Ua:(u===2||C)&&(R=gp),f===0&&x===0?{style:{opacity:Math.max(R,Ua)}}:{style:{opacity:R}}},[r,s]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var Bp=.07,Va=.3,Ka=.95;function Za({speed:o=1.65,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=G({active:!r&&a!=="idle",cycleMsBase:1850,speed:o}),l=$(()=>({row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let f=m-2,x=p-2,y=Math.sqrt(f*f+x*x),_=r||M==="idle"?0:s*Math.PI*2,d=Math.atan2(x,f),u=Math.cos(_)*.7,C=Math.sin(_)*.7,R=Math.hypot(f-u,x-C),A=u+Math.cos(_)*.82,w=C+Math.sin(_)*.82,O=Math.hypot(f-A,x-w),S=Math.max(0,1-Math.abs(R-1.55)/.35),N=Math.max(0,1-Math.acos(Math.cos(d-_))/.9),L=Bp;return R<1.55&&O>1.05?L=Ka:S>.5?L=Va+S*.22:N>.68&&y>1.2&&(L=Va),{style:{opacity:Math.min(Ka,L)}}},[r,s]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var ir=36,Hp=.06,Qa=.3,wp=.96;function Ja({speed:o=1.7,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=ao({active:!r&&a!=="idle",cycleMsBase:1700,steps:ir,speed:o}),l=$(()=>({row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let f=m-2,x=p-2,y=Math.sqrt(f*f+x*x),_=Math.atan2(x,f),d=r||M==="idle"?0:s/ir*Math.PI*2,C=Math.floor(s/ir*8)%8*(Math.PI/4),R=Math.acos(Math.cos(_-C)),A=Math.max(0,1-R/.42),w=Math.max(0,1-Math.acos(Math.cos(_-(C+Math.PI)))/.62),O=Math.max(0,1-Math.abs(Math.abs(f)-Math.abs(x))/.35),S=y<1?0:y<2?1:2,N=Hp;return A>.78&&S>=1?N=wp:A>.48?N=.62:(w>.52&&S===2||O>.9&&S>0)&&(N=Qa),f===0&&x===0?{style:{opacity:Math.max(N,.26)}}:{style:{opacity:N}}},[r,s]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var ja=28,kp=.07,Yp=.95,Gp=.5,Wp=.3;function za({speed:o=1.55,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=ao({active:!r&&a!=="idle",cycleMsBase:1750,steps:ja,speed:o}),l=$(()=>({row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let f=m-2,x=p-2,y=r||M==="idle"?0:s/ja*Math.PI*2,_=Math.sin(x*1.35+y*1.3)*1.15,d=-_,u=_,C=Math.abs(f-d),R=Math.abs(f-u),A=Math.min(C,R),w=Math.cos(x*2+y*2.1)>.55,O=f>Math.min(d,u)&&f<Math.max(d,u),S=kp;return A<.34?S=Yp:A<.8?S=Gp:w&&O&&(S=Wp),{style:{opacity:S}}},[r,s]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var Fp=.07,$p=.95,os=.56,Xp=.28;function ts({speed:o=1.75,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=G({active:!r&&a!=="idle",cycleMsBase:1650,speed:o}),l=$(()=>({row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let f=m-2,x=p-2,y=r||M==="idle"?0:Math.floor(s*10),_=(y+5)%5,d=Math.abs(p-_),u=Math.sin(y/10*Math.PI*2+x*.9),C=Math.round(1+u),R=4-C,A=Fp;return p===_&&m>=C&&m<=R?A=$p:(m===C||m===R)&&d<=1?A=os:(m===C||m===R)&&d===2&&(A=Xp),f===0&&x===0&&d<=1?{style:{opacity:Math.max(A,os)}}:{style:{opacity:A}}},[r,s]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var Up=.07,qp=.34,Vp=.95,Kt=[new Set(["1,1","2,1","3,1","1,3","2,3","3,3"]),new Set(["1,1","2,1","3,1","2,2","1,3","2,3","3,3"]),new Set(["1,1","1,2","1,3","2,1","2,3","3,1","3,2","3,3"]),new Set(["1,1","3,1","2,2","1,3","3,3"]),new Set(["2,1","1,2","3,2","2,3"]),new Set(["1,1","2,1","2,2","2,3","3,3"])];function es({speed:o=1.65,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=G({active:!r&&a!=="idle",cycleMsBase:1680,speed:o}),l=$(()=>({row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let f=m-2,x=p-2,y=Math.sqrt(f*f+x*x),_=Kt.length,d=r||M==="idle"?0:(()=>{let S=Number.isFinite(s)?s:0;return(Math.floor(S*_)%_+_)%_})(),u=Kt[d],C=`${p},${m}`,R=u.has(C),A=(d+Kt.length-1)%Kt.length,w=Kt[A].has(C),O=Up;return R?O=Vp:w?O=qp:y<1.1&&(O=.2),{style:{opacity:O}}},[r,s]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var rs=25,Kp=.07,Zp=.32,Qp=.95;function ns({speed:o=1.1,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=G({active:!r&&a!=="idle",cycleMsBase:1700,speed:o}),l=$(()=>({row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let f=r||M==="idle"?0:Math.floor(s*rs)%rs,x=f%5,y=Math.floor(f/5*2)%2,_=y===0?1:3,d=2,u=Math.abs(p-x),C=Kp;return m===_&&u===0?C=Qp:m===_&&u===1?C=Zp:m===d&&u===0?C=.52:(m===1||m===3)&&u===2&&(C=.24),{style:{opacity:C}}},[r,s]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var Jp=.07,jp=.34,zp=.95,as=4;function ss({speed:o=1.55,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=G({active:!r&&a!=="idle",cycleMsBase:1500,speed:o}),l=$(()=>({row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let x=r||M==="idle"?0:Math.floor(s*as)%as,y=(p+m+x)%2,_=m===1||m===3,d=p===2||m===2,u=Jp;return y===0&&_?u=zp:y===0||d?u=jp:_&&(u=.24),{style:{opacity:u}}},[r,s]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var od=.07,td=.33,ed=.95;function is({speed:o=1.75,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=G({active:!r&&a!=="idle",cycleMsBase:1550,speed:o}),l=$(()=>({row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let x=(r||M==="idle"?0:Math.floor(s*6))%3,y=x,_=4-x,d=[1,3],u=od;return(p===y||p===_)&&d.includes(m)?u=ed:(p===y||p===_)&&m===2?u=.58:(p===2||m===2)&&d.includes(m)===!1?u=td:d.includes(m)&&(u=.22),{style:{opacity:u}}},[r,s]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var rd=.07,nd=.34,ad=.95,gt=[[1,1],[1,2],[1,3],[2,3],[3,3],[3,2],[3,1],[2,1]];function ms({speed:o=1.6,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=G({active:!r&&a!=="idle",cycleMsBase:1280,speed:o}),l=$(()=>({row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let f=r||M==="idle"?0:Math.floor(s*gt.length)%gt.length,[x,y]=gt[f],[_,d]=gt[(f+gt.length-1)%gt.length],u=rd;return p===x&&m===y?u=ad:p===_&&m===d?u=.62:(m===1||m===3)&&(p===1||p===2||p===3)?u=nd:p===2&&m===2&&(u=.2),{style:{opacity:u}}},[r,s]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var sd=.07,id=.34,md=.95,Nt=[new Set(["1,1","2,1","3,1","1,3","2,3","3,3"]),new Set(["1,1","2,1","3,1","2,2","1,3","3,3"]),new Set(["1,1","1,2","1,3","3,1","3,2","3,3"]),new Set(["1,1","2,1","3,1","1,3","2,2","3,3"]),new Set(["1,1","2,2","3,3","1,3","3,1"]),new Set(["2,1","1,2","2,2","3,2","2,3"])];function cs({speed:o=1.5,animated:t=!0,hoverAnimated:e=!1,...n}){let r=b(),{phase:a,onMouseEnter:i,onMouseLeave:c}=D({animated:!!(t&&!r),hoverAnimated:!!(e&&!r),speed:o}),s=G({active:!r&&a!=="idle",cycleMsBase:1500,speed:o}),l=$(()=>({row:p,col:m,phase:M})=>{if(!io(p,m))return{className:"dmx-inactive"};let f=r||M==="idle"?0:Math.floor(s*Nt.length)%Nt.length,x=Nt[f],y=Nt[(f+Nt.length-1)%Nt.length],_=`${p},${m}`,d=sd;return x.has(_)?d=md:y.has(_)?d=id:p===2&&m===2&&(d=.2),{style:{opacity:d}}},[r,s]);return h(F,{...n,size:n.size??36,dotSize:n.dotSize??5,speed:o,pattern:"full",animated:t,phase:a,onMouseEnter:i,onMouseLeave:c,reducedMotion:r,animationResolver:l})}var Ro=7,ls=30,cd=.08,ld=.24,ps=[.96,.72,.52,.34,.2],pd=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]),dd=3,ud=3,Zt=[[1,3],[2,2],[3,1],[4,0],[4,2],[4,4],[4,6],[3,5],[2,4]];function xd(o,t){return o<0||o>=Ro||t<0||t>=Ro?!1:pd.has(`${o},${t}`)}function ds({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=5,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),w=ao({active:!u&&C!=="idle",cycleMsBase:1650,steps:ls,speed:m}),O=x??Math.max(1,Math.floor((o-t*Ro)/(Ro-1))),S=t*Ro+O*(Ro-1),{resolvedColor:N,dotFill:L}=Q(e,n),W={width:v(x==null?o:S),height:v(x==null?o:S),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":L,color:N};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",_o(s),a),style:W,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:O,gridTemplateColumns:`repeat(${Ro}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${Ro}, minmax(0, 1fr))`},children:Array.from({length:Ro*Ro}).map((Y,q)=>{let g=Math.floor(q/Ro),B=q%Ro,T=xd(g,B),P=0;if(T){let E=u||C==="idle"?0:w;P=cd,g===dd&&B===ud&&(P=ld);let I=Math.floor(E/ls*Zt.length)%Zt.length;for(let X=0;X<ps.length;X+=1){let J=(I-X+Zt.length)%Zt.length,[so,eo]=Zt[J];if(g===so&&B===eo){P=Math.max(P,ps[X]);break}}}let k=K(T,P,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!T&&"dmx-inactive",k.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(P,y,_,d)),"--dmx-bloom-level":k.level}},q)})})})}var Oo=7,us=36,xs=.08,fs=.34,hs=.94,fd=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]);function hd(o,t){return o<0||o>=Oo||t<0||t>=Oo?!1:fd.has(`${o},${t}`)}function _s({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.5,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),w=ao({active:!u&&C!=="idle",cycleMsBase:1550,steps:us,speed:m}),S=(u||C==="idle"?0:w)/us,N=x??Math.max(1,Math.floor((o-t*Oo)/(Oo-1))),L=t*Oo+N*(Oo-1),{resolvedColor:W,dotFill:Y}=Q(e,n),q={width:v(x==null?o:L),height:v(x==null?o:L),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":Y,color:W};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",_o(s),a),style:q,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:N,gridTemplateColumns:`repeat(${Oo}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${Oo}, minmax(0, 1fr))`},children:Array.from({length:Oo*Oo}).map((g,B)=>{let T=Math.floor(B/Oo),P=B%Oo,k=hd(T,P),E=0;if(k){let X=(4-T)*.13,J=.5-.5*Math.cos((S+X)*Math.PI*2),so=J*J,eo=.58+(4-T)*.16,co=P===3?.16:0;E=xs+J*(fs-xs)+so*(eo+co)*(hs-fs),E=Math.min(hs,E)}let I=K(k,E,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!k&&"dmx-inactive",I.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(E,y,_,d)),"--dmx-bloom-level":I.level}},B)})})})}var go=7,Ms=36,ys=.03,ve=.07,vs=.94,Ps=.15,_d=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]);function Md(o,t){return o<0||o>=go||t<0||t>=go?!1:_d.has(`${o},${t}`)}function Cs({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.45,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),w=ao({active:!u&&C!=="idle",cycleMsBase:1650,steps:Ms,speed:m}),S=(u||C==="idle"?0:w)/Ms*Math.PI*2,N=Math.cos(S),L=Math.sin(S),W=.5-.5*Math.cos(S),Y=x??Math.max(1,Math.floor((o-t*go)/(go-1))),q=t*go+Y*(go-1),{resolvedColor:g,dotFill:B}=Q(e,n),T={width:v(x==null?o:q),height:v(x==null?o:q),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":B,color:g};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",_o(s),a),style:T,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:Y,gridTemplateColumns:`repeat(${go}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${go}, minmax(0, 1fr))`},children:Array.from({length:go*go}).map((P,k)=>{let E=Math.floor(k/go),I=k%go,X=Md(E,I),J=0;if(X){let eo=E-3,co=I-3,uo=Math.hypot(eo,co),ro=co*N+eo*L,z=Math.abs(co*L-eo*N),to=Math.max(0,ro),lo=Math.max(0,1-z/.45),oo=Math.max(0,1-z/1.15),no=Math.max(.25,1-uo/3.6),mo=oo*Math.max(0,1-to/3.6);J=ys+W*(ve-ys)*no,J=Math.max(J,ve+lo*(vs-ve)),J=Math.max(J,Ps+mo*(ve-Ps)),E===3&&I===3&&(J=Math.max(J,.56)),J=Math.min(vs,J)}let so=K(X,J,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!X&&"dmx-inactive",so.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(J,y,_,d)),"--dmx-bloom-level":so.level}},k)})})})}var No=7,Pe=28,yd=0,vd=0,Pd=.96,bs=[Pd,.52,.3],Cd=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]),Ce=[[1,3],[2,2],[3,1],[4,0],[4,2],[4,4],[4,6],[3,5],[2,4]];function bd(o,t){return o<0||o>=No||t<0||t>=No?!1:Cd.has(`${o},${t}`)}function Ds({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.5,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),w=ao({active:!u&&C!=="idle",cycleMsBase:1450,steps:Pe,speed:m}),O=u||C==="idle"?0:w,S=Math.max(1,Math.floor(Pe/3)),N=x??Math.max(1,Math.floor((o-t*No)/(No-1))),L=t*No+N*(No-1),{resolvedColor:W,dotFill:Y}=Q(e,n),q={width:v(x==null?o:L),height:v(x==null?o:L),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":Y,color:W};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",_o(s),a),style:q,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:N,gridTemplateColumns:`repeat(${No}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${No}, minmax(0, 1fr))`},children:Array.from({length:No*No}).map((g,B)=>{let T=Math.floor(B/No),P=B%No,k=bd(T,P),E=0;if(k){E=T===3&&P===3?vd:yd;for(let X=0;X<3;X+=1){let J=(O+X*S)%Pe,so=Math.floor(J/Pe*Ce.length);for(let eo=0;eo<bs.length;eo+=1){let co=(so-eo+Ce.length)%Ce.length,[uo,ro]=Ce[co];if(T===uo&&P===ro){E=Math.max(E,bs[eo]);break}}}}let I=K(k,E,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!k&&"dmx-inactive",I.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(E,y,_,d)),"--dmx-bloom-level":I.level}},B)})})})}var Lo=7,As=42,Es=.06,Dd=.3,Ad=.92,Ed=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]);function Td(o,t){return o<0||o>=Lo||t<0||t>=Lo?!1:Ed.has(`${o},${t}`)}function Ts({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.8,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),w=ao({active:!u&&C!=="idle",cycleMsBase:1700,steps:As,speed:m}),S=(u||C==="idle"?0:w)/As,L=1+(.5-.5*Math.cos(S*Math.PI*2))*3,W=x??Math.max(1,Math.floor((o-t*Lo)/(Lo-1))),Y=t*Lo+W*(Lo-1),{resolvedColor:q,dotFill:g}=Q(e,n),B={width:v(x==null?o:Y),height:v(x==null?o:Y),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":g,color:q};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",_o(s),a),style:B,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:W,gridTemplateColumns:`repeat(${Lo}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${Lo}, minmax(0, 1fr))`},children:Array.from({length:Lo*Lo}).map((T,P)=>{let k=Math.floor(P/Lo),E=P%Lo,I=Td(k,E),X=0;if(I){let so=Math.abs(k-L),eo=Math.max(0,1-so/2.2),co=eo*eo;X=Es+co*(Ad-Es),so>1.3&&(X=Math.max(X,Dd-Math.min(.18,(so-1.3)*.12))),k===3&&E===3&&(X=Math.max(X,.42))}let J=K(I,X,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!I&&"dmx-inactive",J.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(X,y,_,d)),"--dmx-bloom-level":J.level}},P)})})})}var Bo=7,Is=1,Ss=2,Rs=4,Os=8,gs=16,Ns=32,Ao=.07,be=.36,Qt=.96,De=.82,Jt=.52,mr=.36,Id=.12,Sd=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]);function Ls(o,t,e){if(t<=o)return e>=t?1:0;let n=Math.max(0,Math.min(1,(e-o)/(t-o)));return n*n*(3-2*n)}function Rd(o){let t=-De+o*(5+2*De);return[0,1,2,3,4,5].map(e=>Ls(e-De,e+De,t))}function Od(o,t){return o<0||o>=Bo||t<0||t>=Bo?!1:Sd.has(`${o},${t}`)}function gd(o,t){return o===2&&t===2?Is:o===3&&t===1?Ss:o===4&&t===0?Rs:o===2&&t===4?Os:o===3&&t===5?gs:o===4&&t===6?Ns:null}var Nd={[Is]:0,[Ss]:1,[Rs]:2,[Os]:3,[gs]:4,[Ns]:5};function Ae(o,t){let e=0;for(let n of o)e+=t[n]??0;return e/o.length}function Ld(o,t,e,n,r){let a=c=>Ao+(c-Ao)*n*r,i=gd(o,t);if(i!==null){let c=Nd[i]??0,s=Ao+(Qt-Ao)*(e[c]??0);return a(s)}if(o===1&&t===3){let c=Ae([0,3],e),s=Ao+(Qt-Ao)*c*.92+(be-Ao)*(1-c)*.35;return a(Math.min(Qt,s))}if(o===3&&t===3){let c=Ae([0,1,2,3,4,5],e),s=Ao+(Qt-Ao)*c*.88+(be-Ao)*(1-c)*.4;return a(Math.min(Qt,s))}if(o===4&&t===2){let c=Ae([1,2],e),s=Ao+(be+.28-Ao)*c;return a(s)}if(o===4&&t===4){let c=Ae([4,5],e),s=Ao+(be+.28-Ao)*c;return a(s)}return Ao}function Bd(o){if(o<Jt){let n=o/Jt;return{fills:Rd(n),blinkMul:1,resetMul:1}}if(o<Jt+mr){let n=(o-Jt)/mr,r=Math.floor(n*4)%2===0;return{fills:[1,1,1,1,1,1],blinkMul:r?1:.08,resetMul:1}}let t=(o-Jt-mr)/Id,e=1-Ls(0,1,t);return{fills:[1,1,1,1,1,1],blinkMul:1,resetMul:e}}function Bs({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=2.2,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),O=G({active:!u&&C!=="idle",cycleMsBase:3e3,speed:m}),{fills:S,blinkMul:N,resetMul:L}=u||C==="idle"?{fills:[.55,.55,.55,.55,.55,.55],blinkMul:1,resetMul:1}:Bd(O),W=x??Math.max(1,Math.floor((o-t*Bo)/(Bo-1))),Y=t*Bo+W*(Bo-1),{resolvedColor:q,dotFill:g}=Q(e,n),B={width:v(x==null?o:Y),height:v(x==null?o:Y),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":g,color:q};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",a),style:B,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:W,gridTemplateColumns:`repeat(${Bo}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${Bo}, minmax(0, 1fr))`},children:Array.from({length:Bo*Bo}).map((T,P)=>{let k=Math.floor(P/Bo),E=P%Bo,I=Od(k,E),X=I?Ld(k,E,S,N,L):0,J=K(I,X,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!I&&"dmx-inactive",J.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(X,y,_,d)),"--dmx-bloom-level":J.level}},P)})})})}var Ho=7,Hs=.06,Hd=.38,ws=.96,wd=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]);function kd(o,t){return o<0||o>=Ho||t<0||t>=Ho?!1:wd.has(`${o},${t}`)}function Yd(o,t,e){let n=o+t,r=e*Math.PI*2,a=n*.55-r*1.35,i=.5+.5*Math.cos(a),c=.5+.5*Math.cos(a*2+.4),s=i*i*.92+Math.max(0,c-.35)*.28,l=Hs+s*(ws-Hs);return o===3&&t===3&&(l=Math.max(l,Hd+(s-.25)*.35)),Math.min(ws,l)}function ks({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.65,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),O=G({active:!u&&C!=="idle",cycleMsBase:2200,speed:m}),S=x??Math.max(1,Math.floor((o-t*Ho)/(Ho-1))),N=t*Ho+S*(Ho-1),{resolvedColor:L,dotFill:W}=Q(e,n),Y={width:v(x==null?o:N),height:v(x==null?o:N),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":W,color:L};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",a),style:Y,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:S,gridTemplateColumns:`repeat(${Ho}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${Ho}, minmax(0, 1fr))`},children:Array.from({length:Ho*Ho}).map((q,g)=>{let B=Math.floor(g/Ho),T=g%Ho,P=kd(B,T),E=P?Yd(B,T,u||C==="idle"?.22:O):0,I=K(P,E,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!P&&"dmx-inactive",I.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(E,y,_,d)),"--dmx-bloom-level":I.level}},g)})})})}var wo=7,Lt=.05,Ys=.42,yt=.96,Gd=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]),Wd=new Set(["2,2","3,1","4,0","4,2"]),Fd=new Set(["2,4","3,5","4,4","4,6"]);function $d(o,t){return o<0||o>=wo||t<0||t>=wo?!1:Gd.has(`${o},${t}`)}function Xd(o,t){let e=`${o},${t}`;return o===1&&t===3||o===3&&t===3?"spine":Wd.has(e)?"left":Fd.has(e)?"right":"none"}function Ud(o,t,e){let n=.5-.5*Math.cos(e*Math.PI*2),r=n*n,a=(1-n)*(1-n),i=Math.max(0,1-4*(n-.5)*(n-.5)),c=Xd(o,t);if(c==="none")return 0;if(c==="spine"){if(o===1&&t===3){let p=Ys+i*(yt-Ys)*.95;return Math.min(yt,p)}let l=Lt+i*.55*(yt-Lt)+r*.08+a*.08;return Math.min(yt,l)}if(c==="left"){let l=Lt+r*(yt-Lt);return Math.min(yt,l)}let s=Lt+a*(yt-Lt);return Math.min(yt,s)}function Gs({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.55,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),O=G({active:!u&&C!=="idle",cycleMsBase:1500,speed:m}),S=x??Math.max(1,Math.floor((o-t*wo)/(wo-1))),N=t*wo+S*(wo-1),{resolvedColor:L,dotFill:W}=Q(e,n),Y={width:v(x==null?o:N),height:v(x==null?o:N),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":W,color:L};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",a),style:Y,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:S,gridTemplateColumns:`repeat(${wo}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${wo}, minmax(0, 1fr))`},children:Array.from({length:wo*wo}).map((q,g)=>{let B=Math.floor(g/wo),T=g%wo,P=$d(B,T),E=P?Ud(B,T,u||C==="idle"?.25:O):0,I=K(P,E,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!P&&"dmx-inactive",I.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(E,y,_,d)),"--dmx-bloom-level":I.level}},g)})})})}var ko=7,Ws=.14,Fs=.96,cr=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]),qd=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];function Vd(){let o=new Map,t="3,3";if(!cr.has(t))return o;let e=[[3,3]];o.set(t,0);let n=0;for(;n<e.length;){let[r,a]=e[n];n+=1;let i=o.get(`${r},${a}`);for(let[c,s]of qd){let l=r+c,p=a+s,m=`${l},${p}`;cr.has(m)&&!o.has(m)&&(o.set(m,i+1),e.push([l,p]))}}return o}var $s=Vd(),Kd=Math.max(0,...$s.values());function Zd(o,t){return o<0||o>=ko||t<0||t>=ko?!1:cr.has(`${o},${t}`)}function Qd(o,t,e){if(t<=o)return e>=t?1:0;let n=Math.max(0,Math.min(1,(e-o)/(t-o)));return n*n*(3-2*n)}function Jd(o,t,e){let n=$s.get(`${o},${t}`)??0,r=Math.max(1,Kd),a=e*Math.PI*2,i=n/r*Math.PI*2-a,c=.5+.5*Math.cos(i),s=Qd(.35,1,c),l=Ws+s*(Fs-Ws);return Math.min(Fs,l)}function Xs({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.5,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),O=G({active:!u&&C!=="idle",cycleMsBase:1800,speed:m}),S=x??Math.max(1,Math.floor((o-t*ko)/(ko-1))),N=t*ko+S*(ko-1),{resolvedColor:L,dotFill:W}=Q(e,n),Y={width:v(x==null?o:N),height:v(x==null?o:N),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":W,color:L};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",a),style:Y,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:S,gridTemplateColumns:`repeat(${ko}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${ko}, minmax(0, 1fr))`},children:Array.from({length:ko*ko}).map((q,g)=>{let B=Math.floor(g/ko),T=g%ko,P=Zd(B,T),E=P?Jd(B,T,u||C==="idle"?.18:O):0,I=K(P,E,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!P&&"dmx-inactive",I.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(E,y,_,d)),"--dmx-bloom-level":I.level}},g)})})})}var Yo=7,Us=36,jd=.07,qs=[.94,.68,.42,.24],zd=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]),Vs=[[4,0],[3,1],[4,2],[2,2],[3,3],[1,3],[4,4],[2,4],[4,6],[3,5]];function ou(o,t){return o<0||o>=Yo||t<0||t>=Yo?!1:zd.has(`${o},${t}`)}function Ks({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.8,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),w=ao({active:!u&&C!=="idle",cycleMsBase:1750,steps:Us,speed:m}),O=x??Math.max(1,Math.floor((o-t*Yo)/(Yo-1))),S=t*Yo+O*(Yo-1),{resolvedColor:N,dotFill:L}=Q(e,n),W={width:v(x==null?o:S),height:v(x==null?o:S),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":L,color:N},Y=Vs.length,g=Math.floor((u||C==="idle"?0:w)/Us*Y)%Y;return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",_o(s),a),style:W,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:O,gridTemplateColumns:`repeat(${Yo}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${Yo}, minmax(0, 1fr))`},children:Array.from({length:Yo*Yo}).map((B,T)=>{let P=Math.floor(T/Yo),k=T%Yo,E=ou(P,k),I=0;if(E){I=jd;for(let J=0;J<qs.length;J+=1){let so=(g-J+Y)%Y,[eo,co]=Vs[so];if(P===eo&&k===co){I=Math.max(I,qs[J]);break}}}let X=K(E,I,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!E&&"dmx-inactive",X.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(I,y,_,d)),"--dmx-bloom-level":X.level}},T)})})})}var Go=7,Zs=.13,tu=.36,Qs=.96,eu=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]),ru=1,nu=3;function au(o,t){return o<0||o>=Go||t<0||t>=Go?!1:eu.has(`${o},${t}`)}function su(o,t){return Math.abs(o-ru)+Math.abs(t-nu)}function iu(o,t,e){if(t<=o)return e>=t?1:0;let n=Math.max(0,Math.min(1,(e-o)/(t-o)));return n*n*(3-2*n)}function mu(o,t,e){let n=su(o,t),r=6,a=e*Math.PI*2,i=n/r*Math.PI*2-a,c=.5+.5*Math.cos(i),s=iu(.28,.98,c),l=Zs+s*(Qs-Zs);return o===3&&t===3&&(l=Math.max(l,tu+s*.35)),Math.min(Qs,l)}function Js({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.75,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),O=G({active:!u&&C!=="idle",cycleMsBase:1400,speed:m}),S=x??Math.max(1,Math.floor((o-t*Go)/(Go-1))),N=t*Go+S*(Go-1),{resolvedColor:L,dotFill:W}=Q(e,n),Y={width:v(x==null?o:N),height:v(x==null?o:N),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":W,color:L};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",a),style:Y,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:S,gridTemplateColumns:`repeat(${Go}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${Go}, minmax(0, 1fr))`},children:Array.from({length:Go*Go}).map((q,g)=>{let B=Math.floor(g/Go),T=g%Go,P=au(B,T),E=P?mu(B,T,u||C==="idle"?.18:O):0,I=K(P,E,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!P&&"dmx-inactive",I.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(E,y,_,d)),"--dmx-bloom-level":I.level}},g)})})})}var Wo=7,js=.06,cu=.34,zs=.96,lu=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]);function pu(o,t){return o<0||o>=Wo||t<0||t>=Wo?!1:lu.has(`${o},${t}`)}function oi(o,t,e){if(t<=o)return e>=t?1:0;let n=Math.max(0,Math.min(1,(e-o)/(t-o)));return n*n*(3-2*n)}function du(o,t,e){let n=o-t,r=e*Math.PI*2,a=n*.62-r*1.45,i=.5+.5*Math.cos(a),c=.5+.5*Math.cos(a*2-.55),s=oi(.12,.95,i),l=oi(.38,.92,c),p=s*s*.88+Math.max(0,l-.42)*.32,m=js+p*(zs-js);return o===3&&t===3&&(m=Math.max(m,cu+(p-.22)*.4)),Math.min(zs,m)}function ti({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.5,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),O=G({active:!u&&C!=="idle",cycleMsBase:2300,speed:m}),S=x??Math.max(1,Math.floor((o-t*Wo)/(Wo-1))),N=t*Wo+S*(Wo-1),{resolvedColor:L,dotFill:W}=Q(e,n),Y={width:v(x==null?o:N),height:v(x==null?o:N),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":W,color:L};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",a),style:Y,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:S,gridTemplateColumns:`repeat(${Wo}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${Wo}, minmax(0, 1fr))`},children:Array.from({length:Wo*Wo}).map((q,g)=>{let B=Math.floor(g/Wo),T=g%Wo,P=pu(B,T),E=P?du(B,T,u||C==="idle"?.2:O):0,I=K(P,E,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!P&&"dmx-inactive",I.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(E,y,_,d)),"--dmx-bloom-level":I.level}},g)})})})}var Fo=7,ei=.13,uu=.95,xu=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]),ri=[[4,0],[4,2],[4,4],[4,6],[3,5],[3,3],[3,1],[2,2],[2,4],[1,3]],lr=ri.length,fu=4.25;function hu(o,t){return o<0||o>=Fo||t<0||t>=Fo?!1:xu.has(`${o},${t}`)}function _u(o,t){for(let e=0;e<lr;e+=1){let[n,r]=ri[e];if(n===o&&r===t)return e}return null}function Mu(o,t){return(o%t+t)%t}function yu(o,t,e){return Mu(o-t,e)}function vu(o,t,e){if(t<=o)return e>=t?1:0;let n=Math.max(0,Math.min(1,(e-o)/(t-o)));return n*n*(3-2*n)}function Pu(o,t,e){let n=_u(o,t);if(n===null)return 0;let r=e*lr,a=yu(r,n,lr),i=1-vu(0,fu,a);return ei+i*(uu-ei)}function ni({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.65,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),O=G({active:!u&&C!=="idle",cycleMsBase:1400,speed:m}),S=x??Math.max(1,Math.floor((o-t*Fo)/(Fo-1))),N=t*Fo+S*(Fo-1),{resolvedColor:L,dotFill:W}=Q(e,n),Y={width:v(x==null?o:N),height:v(x==null?o:N),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":W,color:L};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",a),style:Y,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:S,gridTemplateColumns:`repeat(${Fo}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${Fo}, minmax(0, 1fr))`},children:Array.from({length:Fo*Fo}).map((q,g)=>{let B=Math.floor(g/Fo),T=g%Fo,P=hu(B,T),E=P?Pu(B,T,u||C==="idle"?.14:O):0,I=K(P,E,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!P&&"dmx-inactive",I.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(E,y,_,d)),"--dmx-bloom-level":I.level}},g)})})})}var $o=7,ai=.07,Cu=.32,si=.96,bu=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]);function Du(o,t){return o<0||o>=$o||t<0||t>=$o?!1:bu.has(`${o},${t}`)}function ii(o,t,e){if(t<=o)return e>=t?1:0;let n=Math.max(0,Math.min(1,(e-o)/(t-o)));return n*n*(3-2*n)}function Au(o,t,e){let n=e*7.2-.35,r=Math.abs(t-n),a=1-ii(0,.62,r),i=1-ii(.35,1.42,r),c=a*.92+i*.22,s=ai+c*(si-ai);return o===3&&t===3&&(s=Math.max(s,Cu+c*.28)),Math.min(si,s)}function mi({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.45,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),O=G({active:!u&&C!=="idle",cycleMsBase:1500,speed:m}),S=x??Math.max(1,Math.floor((o-t*$o)/($o-1))),N=t*$o+S*($o-1),{resolvedColor:L,dotFill:W}=Q(e,n),Y={width:v(x==null?o:N),height:v(x==null?o:N),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":W,color:L};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",a),style:Y,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:S,gridTemplateColumns:`repeat(${$o}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${$o}, minmax(0, 1fr))`},children:Array.from({length:$o*$o}).map((q,g)=>{let B=Math.floor(g/$o),T=g%$o,P=Du(B,T),E=P?Au(B,T,u||C==="idle"?.12:O):0,I=K(P,E,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!P&&"dmx-inactive",I.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(E,y,_,d)),"--dmx-bloom-level":I.level}},g)})})})}var Xo=7,ci=.08,Eu=.38,li=.96,Tu=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]),pr=[[1,3],[4,0],[4,6]];function Iu(o,t){return o<0||o>=Xo||t<0||t>=Xo?!1:Tu.has(`${o},${t}`)}function Su(o,t,e,n){return Math.abs(o-e)+Math.abs(t-n)}function Ru(o,t,e){if(t<=o)return e>=t?1:0;let n=Math.max(0,Math.min(1,(e-o)/(t-o)));return n*n*(3-2*n)}function dr(o,t,e){let n=Su(o,t,e[0],e[1]);return 1-Ru(0,5.4,n)}function Ou(o,t,e){let n=e*Math.PI*2,r=4,a=Math.max(0,Math.cos(n))**r,i=Math.max(0,Math.cos(n-Math.PI*2/3))**r,c=Math.max(0,Math.cos(n-Math.PI*4/3))**r,s=a+i+c+1e-4,l=dr(o,t,pr[0]),p=dr(o,t,pr[1]),m=dr(o,t,pr[2]),M=(l*a+p*i+m*c)/s,f=ci+M*(li-ci);return o===3&&t===3&&(f=Math.max(f,Eu+M*.32)),Math.min(li,f)}function pi({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.8,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),O=G({active:!u&&C!=="idle",cycleMsBase:1100,speed:m}),S=x??Math.max(1,Math.floor((o-t*Xo)/(Xo-1))),N=t*Xo+S*(Xo-1),{resolvedColor:L,dotFill:W}=Q(e,n),Y={width:v(x==null?o:N),height:v(x==null?o:N),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":W,color:L};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",a),style:Y,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:S,gridTemplateColumns:`repeat(${Xo}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${Xo}, minmax(0, 1fr))`},children:Array.from({length:Xo*Xo}).map((q,g)=>{let B=Math.floor(g/Xo),T=g%Xo,P=Iu(B,T),E=P?Ou(B,T,u||C==="idle"?.15:O):0,I=K(P,E,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!P&&"dmx-inactive",I.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(E,y,_,d)),"--dmx-bloom-level":I.level}},g)})})})}var Uo=7,di=.1,ui=.36,ur=.96,gu=.52,xi=.88,Nu=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]);function Lu(o,t){return o<0||o>=Uo||t<0||t>=Uo?!1:Nu.has(`${o},${t}`)}function Bu(o,t,e){if(t<=o)return e>=t?1:0;let n=Math.max(0,Math.min(1,(e-o)/(t-o)));return n*n*(3-2*n)}function Hu(o,t,e){let n=e*Math.PI*2,r=o-gu*Math.abs(t-3),a=1.85+1.4*Math.sin(n),i=Math.abs(r-a),c=Math.exp(-(i*i)/(xi*xi)),s=Bu(.04,.98,c),l=di+s*(ur-di);return o===3&&t===3&&(l=Math.max(l,ui*.58+s*(ur-ui)*.48)),Math.min(ur,l)}function fi({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.55,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),O=G({active:!u&&C!=="idle",cycleMsBase:2400,speed:m}),S=x??Math.max(1,Math.floor((o-t*Uo)/(Uo-1))),N=t*Uo+S*(Uo-1),{resolvedColor:L,dotFill:W}=Q(e,n),Y={width:v(x==null?o:N),height:v(x==null?o:N),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":W,color:L};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",a),style:Y,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:S,gridTemplateColumns:`repeat(${Uo}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${Uo}, minmax(0, 1fr))`},children:Array.from({length:Uo*Uo}).map((q,g)=>{let B=Math.floor(g/Uo),T=g%Uo,P=Lu(B,T),E=P?Hu(B,T,u||C==="idle"?.12:O):0,I=K(P,E,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!P&&"dmx-inactive",I.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(E,y,_,d)),"--dmx-bloom-level":I.level}},g)})})})}var qo=7,hi=.06,wu=.95,ku=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]),_i=[[4,0],[3,1],[2,2],[1,3],[2,4],[3,5],[4,6],[4,4],[3,3],[4,2]],xr=_i.length,Yu=4.35;function Gu(o,t){return o<0||o>=qo||t<0||t>=qo?!1:ku.has(`${o},${t}`)}function Wu(o,t){for(let e=0;e<xr;e+=1){let[n,r]=_i[e];if(n===o&&r===t)return e}return null}function Fu(o,t){return(o%t+t)%t}function $u(o,t,e){return Fu(o-t,e)}function Xu(o,t,e){if(t<=o)return e>=t?1:0;let n=Math.max(0,Math.min(1,(e-o)/(t-o)));return n*n*(3-2*n)}function Uu(o,t,e){let n=Wu(o,t);if(n===null)return 0;let r=e*xr,a=$u(r,n,xr),i=1-Xu(0,Yu,a);return hi+i*(wu-hi)}function Mi({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.8,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),O=G({active:!u&&C!=="idle",cycleMsBase:1500,speed:m}),S=x??Math.max(1,Math.floor((o-t*qo)/(qo-1))),N=t*qo+S*(qo-1),{resolvedColor:L,dotFill:W}=Q(e,n),Y={width:v(x==null?o:N),height:v(x==null?o:N),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":W,color:L};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",a),style:Y,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:S,gridTemplateColumns:`repeat(${qo}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${qo}, minmax(0, 1fr))`},children:Array.from({length:qo*qo}).map((q,g)=>{let B=Math.floor(g/qo),T=g%qo,P=Gu(B,T),E=P?Uu(B,T,u||C==="idle"?.12:O):0,I=K(P,E,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!P&&"dmx-inactive",I.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(E,y,_,d)),"--dmx-bloom-level":I.level}},g)})})})}var Vo=7,qu=.1,yi=.22,Vu=.96,Ku=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]);function Zu(o,t){return o<0||o>=Vo||t<0||t>=Vo?!1:Ku.has(`${o},${t}`)}function Qu(o,t,e){if(t<=o)return e>=t?1:0;let n=Math.max(0,Math.min(1,(e-o)/(t-o)));return n*n*(3-2*n)}function Ju(o,t,e){if(o===3&&t===3)return qu;let n=.5+.5*Math.sin(e*Math.PI*2),r=Qu(.2,.94,n);return yi+r*(Vu-yi)}function vi({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.6,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),O=G({active:!u&&C!=="idle",cycleMsBase:1600,speed:m}),S=x??Math.max(1,Math.floor((o-t*Vo)/(Vo-1))),N=t*Vo+S*(Vo-1),{resolvedColor:L,dotFill:W}=Q(e,n),Y={width:v(x==null?o:N),height:v(x==null?o:N),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":W,color:L};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",a),style:Y,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:S,gridTemplateColumns:`repeat(${Vo}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${Vo}, minmax(0, 1fr))`},children:Array.from({length:Vo*Vo}).map((q,g)=>{let B=Math.floor(g/Vo),T=g%Vo,P=Zu(B,T),E=P?Ju(B,T,u||C==="idle"?.2:O):0,I=K(P,E,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!P&&"dmx-inactive",I.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(E,y,_,d)),"--dmx-bloom-level":I.level}},g)})})})}var Ko=7,Pi=.08,ju=.38,Ci=.96,bi=3,Di=3,zu=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]),Ai=.58;function ox(o,t){return o<0||o>=Ko||t<0||t>=Ko?!1:zu.has(`${o},${t}`)}function tx(o,t){let e=o-t;for(;e>Math.PI;)e-=Math.PI*2;for(;e<-Math.PI;)e+=Math.PI*2;return e}function fr(o,t,e){if(t<=o)return e>=t?1:0;let n=Math.max(0,Math.min(1,(e-o)/(t-o)));return n*n*(3-2*n)}function ex(o,t,e){if(o===bi&&t===Di){let p=.5+.5*Math.sin(e*Math.PI*2),m=fr(.12,.9,p);return ju+m*.22}let n=e*Math.PI*2,r=Math.atan2(o-bi,t-Di),a=tx(r,n),i=Math.exp(-(a*a)/(Ai*Ai)),c=fr(.05,.98,i),s=.5+.5*Math.cos(r*2-n*1.15),l=fr(.45,.92,s)*.18;return Math.min(Ci,Pi+(c+l)*(Ci-Pi))}function Ei({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.5,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),O=G({active:!u&&C!=="idle",cycleMsBase:1400,speed:m}),S=x??Math.max(1,Math.floor((o-t*Ko)/(Ko-1))),N=t*Ko+S*(Ko-1),{resolvedColor:L,dotFill:W}=Q(e,n),Y={width:v(x==null?o:N),height:v(x==null?o:N),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":W,color:L};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",a),style:Y,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:S,gridTemplateColumns:`repeat(${Ko}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${Ko}, minmax(0, 1fr))`},children:Array.from({length:Ko*Ko}).map((q,g)=>{let B=Math.floor(g/Ko),T=g%Ko,P=ox(B,T),E=P?ex(B,T,u||C==="idle"?.12:O):0,I=K(P,E,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!P&&"dmx-inactive",I.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(E,y,_,d)),"--dmx-bloom-level":I.level}},g)})})})}var Zo=7,hr=.08,Ii=.94,rx=.2,nx=new Set(["1,3","2,2","2,4","3,1","3,3","3,5","4,0","4,2","4,4","4,6"]),Si=[[1,3],[2,2],[3,1],[4,0],[4,2],[4,4],[4,6],[3,5],[2,4]],Bt=Si.length,ax=3.35,sx=Bt/2;function ix(o,t){return o<0||o>=Zo||t<0||t>=Zo?!1:nx.has(`${o},${t}`)}function mx(o,t){for(let e=0;e<Bt;e+=1){let[n,r]=Si[e];if(n===o&&r===t)return e}return null}function Ri(o,t){return(o%t+t)%t}function cx(o,t,e){return Ri(o-t,e)}function lx(o,t,e){if(t<=o)return e>=t?1:0;let n=Math.max(0,Math.min(1,(e-o)/(t-o)));return n*n*(3-2*n)}function Ti(o,t,e){if(t===null)return hr;let n=cx(o,t,e),r=1-lx(0,ax,n);return hr+r*(Ii-hr)}function px(o,t,e){if(o===3&&t===3)return rx;let n=mx(o,t),r=e*Bt,a=Ri(r+sx,Bt),i=Ti(r,n,Bt),c=Ti(a,n,Bt);return Math.min(Ii,Math.max(i,c))}function Oi({size:o=30,dotSize:t=6.5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.7,animated:M=!0,hoverAnimated:f=!1,cellPadding:x,opacityBase:y,opacityMid:_,opacityPeak:d}){let u=b(),{phase:C,onMouseEnter:R,onMouseLeave:A}=D({animated:!!(M&&!u),hoverAnimated:!!(f&&!u),speed:m}),O=G({active:!u&&C!=="idle",cycleMsBase:1800,speed:m}),S=x??Math.max(1,Math.floor((o-t*Zo)/(Zo-1))),N=t*Zo+S*(Zo-1),{resolvedColor:L,dotFill:W}=Q(e,n),Y={width:v(x==null?o:N),height:v(x==null?o:N),"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,"--dmx-dot-fill":W,color:L};return h("div",{role:"status","aria-live":"polite","aria-label":r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",a),style:Y,onMouseEnter:R,onMouseLeave:A,children:h("div",{className:"dmx-grid",style:{gap:S,gridTemplateColumns:`repeat(${Zo}, minmax(0, 1fr))`,gridTemplateRows:`repeat(${Zo}, minmax(0, 1fr))`},children:Array.from({length:Zo*Zo}).map((q,g)=>{let B=Math.floor(g/Zo),T=g%Zo,P=ix(B,T),E=P?px(B,T,u||C==="idle"?.1:O):0,I=K(P,E,c,s,y,_,d);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!P&&"dmx-inactive",I.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(E,y,_,d)),"--dmx-bloom-level":I.level}},g)})})})}var pt=[3,4,5,4,3],Ee=.1,dx=.2,Ni=.96,ux=.1,xx=5,fx=Math.sqrt(3)/2;function hx(o,t,e){return o*pt[2]+Math.floor((pt[2]-t)/2)+e}var Li=["0,0","0,1","0,2","1,3","2,4","3,3","4,2","4,1","4,0","3,0","2,0","1,0"],Te=Li.length,_x=Te/2;function _r(o){if(!(o==null||!Number.isFinite(o)))return Math.min(1,Math.max(0,o))}function Bi(o,t){return(o%t+t)%t}function Mx(o,t,e){if(t<=o)return e>=t?1:0;let n=Math.max(0,Math.min(1,(e-o)/(t-o)));return n*n*(3-2*n)}function gi(o,t){if(t===null)return Ee;let e=Bi(o-t,Te),n=1-Mx(0,xx,e);return Ee+n*(Ni-Ee)}function yx(o,t){if(o==="2,2")return ux;let e=Li.indexOf(o),n=e===-1?null:e,r=t*Te,a=Bi(r+_x,Te),i=Math.max(gi(r,n),gi(a,n)*.74);if(n!==null)return Math.min(Ni,i);let[,c]=o.split(",").map(Number);return Math.max(Ee,c===2?dx:.18)}function Hi({size:o=34,dotSize:t=5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.6,animated:M=!0,hoverAnimated:f=!1,pattern:x="full",cellPadding:y,boxSize:_,minSize:d,opacityBase:u,opacityMid:C,opacityPeak:R}){let A=b(),{phase:w,onMouseEnter:O,onMouseLeave:S}=D({animated:!!(M&&!A),hoverAnimated:!!(f&&!A),speed:m}),N=G({active:!A&&w!=="idle",cycleMsBase:1500,speed:m}),L=y??Math.max(1,Math.floor((o-t*pt[2])/(pt[2]-1))),W=t+L,Y=Math.max(1,W*fx-t),q=t*pt[2]+L*(pt[2]-1),g=t*pt.length+Y*(pt.length-1),B=Math.max(q,g),T=Math.max(_??B,d??0),P=_!=null||d!=null,k=P&&B>0?T/B:1,E=_r(u),I=_r(C),X=_r(R),J=A||w==="idle"?.08:N,so=yo(x),{resolvedColor:eo,dotFill:co}=Q(e,n),uo={width:v(q),height:v(g),"--dmx-dot-fill":co,color:eo,"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,...E!==void 0&&{"--dmx-opacity-base":E},...I!==void 0&&{"--dmx-opacity-mid":I},...X!==void 0&&{"--dmx-opacity-peak":X},...P?{transform:`scale(${k})`,transformOrigin:"center center"}:{minWidth:d,minHeight:d}},ro=h("div",{role:P?void 0:"status","aria-live":P?void 0:"polite","aria-label":P?void 0:r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",!P&&a),style:uo,onMouseEnter:P?void 0:O,onMouseLeave:P?void 0:S,children:h("div",{style:{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:v(Y),width:"100%",height:"100%"},children:pt.map((z,to)=>h("div",{style:{display:"flex",justifyContent:"center",gap:v(L)},children:Array.from({length:z}).map((lo,oo)=>{let no=`${to},${oo}`,mo=so.includes(hx(to,z,oo)),ho=mo?yx(no,J):0,Jo=K(mo,ho,c,s,E,I,X);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!mo&&"dmx-inactive",Jo.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(ho,E,I,X)),"--dmx-bloom-level":Jo.level}},no)})},to))})});return P?h("div",{role:"status","aria-live":"polite","aria-label":r,className:a,style:{display:"inline-flex",alignItems:"center",justifyContent:"center",width:v(T),height:v(T),minWidth:d==null?void 0:v(d),minHeight:d==null?void 0:v(d),overflow:"hidden"},onMouseEnter:O,onMouseLeave:S,children:ro}):ro}var ot=[3,4,5,4,3],vx=.08,Px=.44,Cx=.98,wi=Math.sqrt(3)/2;function bx(o,t,e){return o*ot[2]+Math.floor((ot[2]-t)/2)+e}var Dx=.34;function Mr(o){if(!(o==null||!Number.isFinite(o)))return Math.min(1,Math.max(0,o))}function yr(o,t){let e=Math.abs(Math.atan2(Math.sin(o-t),Math.cos(o-t)));return Math.min(e,Math.PI*2-e)}function Ax(o,t){let e=ot[o]??1,n=t-(e-1)/2,r=(o-2)*wi,a=Math.sqrt(n*n+r*r);return{angle:Math.atan2(r,n),radius:a}}function Ex(o,t,e){let{angle:n,radius:r}=Ax(o,t);if(r<.01)return Px+Math.sin(e*Math.PI*2)*.18;let a=e*Math.PI*2,i=yr(n,a),c=yr(n,a+Math.PI*2/3),s=yr(n,a+Math.PI*4/3),l=Math.min(i,c,s),p=Math.max(0,1-l/Dx),m=.5+.5*Math.sin(e*Math.PI*2-r*2.2),M=r>1.7?m*.24:0;return Math.min(Cx,vx+p*.78+M)}function ki({size:o=34,dotSize:t=5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.7,animated:M=!0,hoverAnimated:f=!1,pattern:x="full",cellPadding:y,boxSize:_,minSize:d,opacityBase:u,opacityMid:C,opacityPeak:R}){let A=b(),{phase:w,onMouseEnter:O,onMouseLeave:S}=D({animated:!!(M&&!A),hoverAnimated:!!(f&&!A),speed:m}),N=G({active:!A&&w!=="idle",cycleMsBase:1500,speed:m}),L=y??Math.max(1,Math.floor((o-t*ot[2])/(ot[2]-1))),W=t+L,Y=Math.max(1,W*wi-t),q=t*ot[2]+L*(ot[2]-1),g=t*ot.length+Y*(ot.length-1),B=Math.max(q,g),T=Math.max(_??B,d??0),P=_!=null||d!=null,k=P&&B>0?T/B:1,E=Mr(u),I=Mr(C),X=Mr(R),J=A||w==="idle"?.06:N,so=yo(x),{resolvedColor:eo,dotFill:co}=Q(e,n),uo={width:v(q),height:v(g),"--dmx-dot-fill":co,color:eo,"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,...E!==void 0&&{"--dmx-opacity-base":E},...I!==void 0&&{"--dmx-opacity-mid":I},...X!==void 0&&{"--dmx-opacity-peak":X},...P?{transform:`scale(${k})`,transformOrigin:"center center"}:{minWidth:d,minHeight:d}},ro=h("div",{role:P?void 0:"status","aria-live":P?void 0:"polite","aria-label":P?void 0:r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",!P&&a),style:uo,onMouseEnter:P?void 0:O,onMouseLeave:P?void 0:S,children:h("div",{style:{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:v(Y),width:"100%",height:"100%"},children:ot.map((z,to)=>h("div",{style:{display:"flex",justifyContent:"center",gap:v(L)},children:Array.from({length:z}).map((lo,oo)=>{let no=so.includes(bx(to,z,oo)),mo=no?Ex(to,oo,J):0,ho=K(no,mo,c,s,E,I,X);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!no&&"dmx-inactive",ho.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(mo,E,I,X)),"--dmx-bloom-level":ho.level}},`${to},${oo}`)})},to))})});return P?h("div",{role:"status","aria-live":"polite","aria-label":r,className:a,style:{display:"inline-flex",alignItems:"center",justifyContent:"center",width:v(T),height:v(T),minWidth:d==null?void 0:v(d),minHeight:d==null?void 0:v(d),overflow:"hidden"},onMouseEnter:O,onMouseLeave:S,children:ro}):ro}var tt=[3,4,5,4,3],Tx=.08,Ix=.96,Gi=Math.sqrt(3)/2;function Sx(o,t,e){return o*tt[2]+Math.floor((tt[2]-t)/2)+e}var Rx=.55;function vr(o){if(!(o==null||!Number.isFinite(o)))return Math.min(1,Math.max(0,o))}function Ox(o,t){let e=tt[o]??1;return{x:t-(e-1)/2,y:(o-2)*Gi}}function gx(o){let t=(o%1+1)%1;return 1-Math.abs(t*2-1)}function Yi(o){return Math.max(0,1-Math.abs(o)/Rx)}function Nx(o,t,e){let{x:n,y:r}=Ox(o,t),a=gx(e)*3.9-1.95,i=n*.86+r*.5,c=n*-.86+r*.5,s=Yi(i-a),l=Yi(c+a),p=Math.sqrt(n*n+r*r),m=Math.max(0,1-Math.abs(a)/.68)*Math.max(0,1-p/1.9),M=.16*Math.max(0,1-Math.abs(r-a*.22)/1.2);return Math.min(Ix,Tx+s*.7+l*.7+m*.42+M)}function Wi({size:o=34,dotSize:t=5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.45,animated:M=!0,hoverAnimated:f=!1,pattern:x="full",cellPadding:y,boxSize:_,minSize:d,opacityBase:u,opacityMid:C,opacityPeak:R}){let A=b(),{phase:w,onMouseEnter:O,onMouseLeave:S}=D({animated:!!(M&&!A),hoverAnimated:!!(f&&!A),speed:m}),N=G({active:!A&&w!=="idle",cycleMsBase:1850,speed:m}),L=y??Math.max(1,Math.floor((o-t*tt[2])/(tt[2]-1))),W=t+L,Y=Math.max(1,W*Gi-t),q=t*tt[2]+L*(tt[2]-1),g=t*tt.length+Y*(tt.length-1),B=Math.max(q,g),T=Math.max(_??B,d??0),P=_!=null||d!=null,k=P&&B>0?T/B:1,E=vr(u),I=vr(C),X=vr(R),J=A||w==="idle"?.12:N,so=yo(x),{resolvedColor:eo,dotFill:co}=Q(e,n),uo={width:v(q),height:v(g),"--dmx-dot-fill":co,color:eo,"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,...E!==void 0&&{"--dmx-opacity-base":E},...I!==void 0&&{"--dmx-opacity-mid":I},...X!==void 0&&{"--dmx-opacity-peak":X},...P?{transform:`scale(${k})`,transformOrigin:"center center"}:{minWidth:d,minHeight:d}},ro=h("div",{role:P?void 0:"status","aria-live":P?void 0:"polite","aria-label":P?void 0:r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",!P&&a),style:uo,onMouseEnter:P?void 0:O,onMouseLeave:P?void 0:S,children:h("div",{style:{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:v(Y),width:"100%",height:"100%"},children:tt.map((z,to)=>h("div",{style:{display:"flex",justifyContent:"center",gap:v(L)},children:Array.from({length:z}).map((lo,oo)=>{let no=so.includes(Sx(to,z,oo)),mo=no?Nx(to,oo,J):0,ho=K(no,mo,c,s,E,I,X);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!no&&"dmx-inactive",ho.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(mo,E,I,X)),"--dmx-bloom-level":ho.level}},`${to},${oo}`)})},to))})});return P?h("div",{role:"status","aria-live":"polite","aria-label":r,className:a,style:{display:"inline-flex",alignItems:"center",justifyContent:"center",width:v(T),height:v(T),minWidth:d==null?void 0:v(d),minHeight:d==null?void 0:v(d),overflow:"hidden"},onMouseEnter:O,onMouseLeave:S,children:ro}):ro}var et=[3,4,5,4,3],Ie=.08,Lx=.36,Fi=.98,Xi=Math.sqrt(3)/2;function Bx(o,t,e){return o*et[2]+Math.floor((et[2]-t)/2)+e}var Hx=2.2,Cr=["0,2","1,3","2,4","3,3","4,2","3,0","2,0","1,0","0,0"],wx={"0,2":["0,1","1,2"],"1,3":["1,2","2,3"],"2,4":["2,3","2,2"],"3,3":["3,2","2,3"],"4,2":["4,1","3,2"],"3,0":["3,1","2,1"],"2,0":["2,1","2,2"],"1,0":["1,1","2,1"],"0,0":["0,1","1,1"]},jt=Cr.length;function Pr(o){if(!(o==null||!Number.isFinite(o)))return Math.min(1,Math.max(0,o))}function kx(o,t){let e=et[o]??1;return{x:t-(e-1)/2,y:(o-2)*Xi}}function $i(o,t){return(o%t+t)%t}function Yx(o,t,e){let n=`${o},${t}`,r=e*jt,a=Cr.indexOf(n),i=Ie;if(a>=0){let p=$i(r-a,jt),m=Math.max(0,1-p/Hx);i=Math.max(i,Ie+m*(Fi-Ie))}for(let p=0;p<jt;p+=1){let m=Cr[p];if(!wx[m].includes(n))continue;let M=$i(r-p,jt),f=Math.max(0,1-Math.abs(M-.55)/1.45);i=Math.max(i,Ie+f*.52)}if(n==="2,2"){let p=.5+.5*Math.sin(e*Math.PI*jt);i=Math.max(i,Lx+p*.22)}let{x:c,y:s}=kx(o,t),l=Math.max(0,1-Math.sqrt(c*c+s*s)/2.35)*.1;return Math.min(Fi,i+l)}function Ui({size:o=34,dotSize:t=5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.5,animated:M=!0,hoverAnimated:f=!1,pattern:x="full",cellPadding:y,boxSize:_,minSize:d,opacityBase:u,opacityMid:C,opacityPeak:R}){let A=b(),{phase:w,onMouseEnter:O,onMouseLeave:S}=D({animated:!!(M&&!A),hoverAnimated:!!(f&&!A),speed:m}),N=G({active:!A&&w!=="idle",cycleMsBase:1650,speed:m}),L=y??Math.max(1,Math.floor((o-t*et[2])/(et[2]-1))),W=t+L,Y=Math.max(1,W*Xi-t),q=t*et[2]+L*(et[2]-1),g=t*et.length+Y*(et.length-1),B=Math.max(q,g),T=Math.max(_??B,d??0),P=_!=null||d!=null,k=P&&B>0?T/B:1,E=Pr(u),I=Pr(C),X=Pr(R),J=A||w==="idle"?.12:N,so=yo(x),{resolvedColor:eo,dotFill:co}=Q(e,n),uo={width:v(q),height:v(g),"--dmx-dot-fill":co,color:eo,"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,...E!==void 0&&{"--dmx-opacity-base":E},...I!==void 0&&{"--dmx-opacity-mid":I},...X!==void 0&&{"--dmx-opacity-peak":X},...P?{transform:`scale(${k})`,transformOrigin:"center center"}:{minWidth:d,minHeight:d}},ro=h("div",{role:P?void 0:"status","aria-live":P?void 0:"polite","aria-label":P?void 0:r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",!P&&a),style:uo,onMouseEnter:P?void 0:O,onMouseLeave:P?void 0:S,children:h("div",{style:{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:v(Y),width:"100%",height:"100%"},children:et.map((z,to)=>h("div",{style:{display:"flex",justifyContent:"center",gap:v(L)},children:Array.from({length:z}).map((lo,oo)=>{let no=so.includes(Bx(to,z,oo)),mo=no?Yx(to,oo,J):0,ho=K(no,mo,c,s,E,I,X);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!no&&"dmx-inactive",ho.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(mo,E,I,X)),"--dmx-bloom-level":ho.level}},`${to},${oo}`)})},to))})});return P?h("div",{role:"status","aria-live":"polite","aria-label":r,className:a,style:{display:"inline-flex",alignItems:"center",justifyContent:"center",width:v(T),height:v(T),minWidth:d==null?void 0:v(d),minHeight:d==null?void 0:v(d),overflow:"hidden"},onMouseEnter:O,onMouseLeave:S,children:ro}):ro}var rt=[3,4,5,4,3],Gx=.08,Wx=.96,Vi=Math.sqrt(3)/2;function Fx(o,t,e){return o*rt[2]+Math.floor((rt[2]-t)/2)+e}function br(o){if(!(o==null||!Number.isFinite(o)))return Math.min(1,Math.max(0,o))}function $x(o,t){let e=rt[o]??1,n=t-(e-1)/2,r=(o-2)*Vi;return{angle:Math.atan2(r,n),radius:Math.sqrt(n*n+r*r)}}function qi(o){let t=(o%1+1)%1;return Math.max(0,1-Math.abs(t*2-1)/.55)}function Xx(o,t,e){let{angle:n,radius:r}=$x(o,t),a=e+r*.18+n/(Math.PI*2),i=e*.72-r*.16-n/(Math.PI*2),c=qi(a),s=qi(i)*.55,l=r<.1?.54+Math.sin(e*Math.PI*4)*.26:0;return Math.min(Wx,Gx+c*.7+s*.42+l)}function Ki({size:o=34,dotSize:t=5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.75,animated:M=!0,hoverAnimated:f=!1,pattern:x="full",cellPadding:y,boxSize:_,minSize:d,opacityBase:u,opacityMid:C,opacityPeak:R}){let A=b(),{phase:w,onMouseEnter:O,onMouseLeave:S}=D({animated:!!(M&&!A),hoverAnimated:!!(f&&!A),speed:m}),N=G({active:!A&&w!=="idle",cycleMsBase:1450,speed:m}),L=y??Math.max(1,Math.floor((o-t*rt[2])/(rt[2]-1))),W=t+L,Y=Math.max(1,W*Vi-t),q=t*rt[2]+L*(rt[2]-1),g=t*rt.length+Y*(rt.length-1),B=Math.max(q,g),T=Math.max(_??B,d??0),P=_!=null||d!=null,k=P&&B>0?T/B:1,E=br(u),I=br(C),X=br(R),J=A||w==="idle"?.18:N,so=yo(x),{resolvedColor:eo,dotFill:co}=Q(e,n),uo={width:v(q),height:v(g),"--dmx-dot-fill":co,color:eo,"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,...E!==void 0&&{"--dmx-opacity-base":E},...I!==void 0&&{"--dmx-opacity-mid":I},...X!==void 0&&{"--dmx-opacity-peak":X},...P?{transform:`scale(${k})`,transformOrigin:"center center"}:{minWidth:d,minHeight:d}},ro=h("div",{role:P?void 0:"status","aria-live":P?void 0:"polite","aria-label":P?void 0:r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",!P&&a),style:uo,onMouseEnter:P?void 0:O,onMouseLeave:P?void 0:S,children:h("div",{style:{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:v(Y),width:"100%",height:"100%"},children:rt.map((z,to)=>h("div",{style:{display:"flex",justifyContent:"center",gap:v(L)},children:Array.from({length:z}).map((lo,oo)=>{let no=so.includes(Fx(to,z,oo)),mo=no?Xx(to,oo,J):0,ho=K(no,mo,c,s,E,I,X);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!no&&"dmx-inactive",ho.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(mo,E,I,X)),"--dmx-bloom-level":ho.level}},`${to},${oo}`)})},to))})});return P?h("div",{role:"status","aria-live":"polite","aria-label":r,className:a,style:{display:"inline-flex",alignItems:"center",justifyContent:"center",width:v(T),height:v(T),minWidth:d==null?void 0:v(d),minHeight:d==null?void 0:v(d),overflow:"hidden"},onMouseEnter:O,onMouseLeave:S,children:ro}):ro}var nt=[3,4,5,4,3],Ux=.1,qx=.98,Vx=Math.sqrt(3)/2;function Kx(o,t,e){return o*nt[2]+Math.floor((nt[2]-t)/2)+e}var Se=4;function Dr(o){if(!(o==null||!Number.isFinite(o)))return Math.min(1,Math.max(0,o))}function Zi(o,t){let e=Math.abs(o-t)%Se;return Math.min(e,Se-e)}function Zx(o,t,e){let n=nt[o]??1,r=t-(n-1)/2,a=o-2,i=a+Math.abs(r)*.92+1.55,c=-a+Math.abs(r)*.92+1.55,s=e*Se,l=Math.max(0,1-Zi(i,s)/.78),p=Math.max(0,1-Zi(c,s+Se/2)/.92),m=o===2&&t===2?.18:0;return Math.min(qx,Ux+l*.78+p*.38+m)}function Qi({size:o=34,dotSize:t=5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.55,animated:M=!0,hoverAnimated:f=!1,pattern:x="full",cellPadding:y,boxSize:_,minSize:d,opacityBase:u,opacityMid:C,opacityPeak:R}){let A=b(),{phase:w,onMouseEnter:O,onMouseLeave:S}=D({animated:!!(M&&!A),hoverAnimated:!!(f&&!A),speed:m}),N=G({active:!A&&w!=="idle",cycleMsBase:1260,speed:m}),L=A||w==="idle"?.12:N,W=yo(x),Y=y??Math.max(1,Math.floor((o-t*nt[2])/(nt[2]-1))),q=Math.max(1,(t+Y)*Vx-t),g=t*nt[2]+Y*(nt[2]-1),B=t*nt.length+q*(nt.length-1),T=Math.max(g,B),P=Math.max(_??T,d??0),k=_!=null||d!=null,E=k&&T>0?P/T:1,I=Dr(u),X=Dr(C),J=Dr(R),{resolvedColor:so,dotFill:eo}=Q(e,n),co={width:v(g),height:v(B),"--dmx-dot-fill":eo,color:so,"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,...I!==void 0&&{"--dmx-opacity-base":I},...X!==void 0&&{"--dmx-opacity-mid":X},...J!==void 0&&{"--dmx-opacity-peak":J},...k?{transform:`scale(${E})`,transformOrigin:"center center"}:{minWidth:d,minHeight:d}},uo=h("div",{role:k?void 0:"status","aria-live":k?void 0:"polite","aria-label":k?void 0:r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",!k&&a),style:co,onMouseEnter:k?void 0:O,onMouseLeave:k?void 0:S,children:h("div",{style:{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:v(q),width:"100%",height:"100%"},children:nt.map((ro,z)=>h("div",{style:{display:"flex",justifyContent:"center",gap:v(Y)},children:Array.from({length:ro}).map((to,lo)=>{let oo=W.includes(Kx(z,ro,lo)),no=oo?Zx(z,lo,L):0,mo=K(oo,no,c,s,I,X,J);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!oo&&"dmx-inactive",mo.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(no,I,X,J)),"--dmx-bloom-level":mo.level}},`${z},${lo}`)})},z))})});return k?h("div",{role:"status","aria-live":"polite","aria-label":r,className:a,style:{display:"inline-flex",alignItems:"center",justifyContent:"center",width:v(P),height:v(P),minWidth:d==null?void 0:v(d),minHeight:d==null?void 0:v(d),overflow:"hidden"},onMouseEnter:O,onMouseLeave:S,children:uo}):uo}var dt=[3,4,5,4,3],Qx=.2,Jx=.32,jx=.98,zx=Math.sqrt(3)/2;function of(o,t,e){return o*dt[2]+Math.floor((dt[2]-t)/2)+e}var Ar=[{"0,0":"x","0,1":"x","0,2":"x","1,1":"o","1,2":"o","2,2":"x","3,1":"o","3,2":"o","4,0":"x","4,1":"x","4,2":"x"},{"0,1":"o","1,0":"x","1,1":"x","1,2":"x","1,3":"x","2,2":"o","3,0":"x","3,1":"x","3,2":"x","3,3":"x","4,1":"o"},{"0,1":"x","1,1":"x","1,2":"x","2,0":"o","2,1":"x","2,2":"x","2,3":"x","2,4":"o","3,1":"x","3,2":"x","4,1":"x"},{"0,0":"o","0,2":"o","1,0":"x","1,3":"x","2,1":"x","2,2":"o","2,3":"x","3,0":"x","3,3":"x","4,0":"o","4,2":"o"}];function Er(o){if(!(o==null||!Number.isFinite(o)))return Math.min(1,Math.max(0,o))}function Ji({size:o=34,dotSize:t=5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.9,animated:M=!0,hoverAnimated:f=!1,pattern:x="full",cellPadding:y,boxSize:_,minSize:d,opacityBase:u,opacityMid:C,opacityPeak:R}){let A=b(),{phase:w,onMouseEnter:O,onMouseLeave:S}=D({animated:!!(M&&!A),hoverAnimated:!!(f&&!A),speed:m}),N=ao({active:!A&&w!=="idle",cycleMsBase:1520,steps:Ar.length,speed:m}),L=Ar[A||w==="idle"?0:N]??Ar[0],W=y??Math.max(1,Math.floor((o-t*dt[2])/(dt[2]-1))),Y=Math.max(1,(t+W)*zx-t),q=t*dt[2]+W*(dt[2]-1),g=t*dt.length+Y*(dt.length-1),B=Math.max(q,g),T=Math.max(_??B,d??0),P=_!=null||d!=null,k=P&&B>0?T/B:1,E=Er(u),I=Er(C),X=Er(R),J=yo(x),{resolvedColor:so,dotFill:eo}=Q(e,n),co={width:v(q),height:v(g),"--dmx-dot-fill":eo,color:so,"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,...E!==void 0&&{"--dmx-opacity-base":E},...I!==void 0&&{"--dmx-opacity-mid":I},...X!==void 0&&{"--dmx-opacity-peak":X},...P?{transform:`scale(${k})`,transformOrigin:"center center"}:{minWidth:d,minHeight:d}},uo=h("div",{role:P?void 0:"status","aria-live":P?void 0:"polite","aria-label":P?void 0:r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",!P&&a),style:co,onMouseEnter:P?void 0:O,onMouseLeave:P?void 0:S,children:h("div",{style:{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:v(Y),width:"100%",height:"100%"},children:dt.map((ro,z)=>h("div",{style:{display:"flex",justifyContent:"center",gap:v(W)},children:Array.from({length:ro}).map((to,lo)=>{let oo=L[`${z},${lo}`],no=J.includes(of(z,ro,lo)),mo=no?oo==="x"?jx:oo==="o"?Jx:Qx:0,ho=K(no,mo,c,s,E,I,X);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!no&&"dmx-inactive",ho.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(mo,E,I,X)),"--dmx-bloom-level":ho.level,transition:"opacity 170ms ease-out"}},`${z},${lo}`)})},z))})});return P?h("div",{role:"status","aria-live":"polite","aria-label":r,className:a,style:{display:"inline-flex",alignItems:"center",justifyContent:"center",width:v(T),height:v(T),minWidth:d==null?void 0:v(d),minHeight:d==null?void 0:v(d),overflow:"hidden"},onMouseEnter:O,onMouseLeave:S,children:uo}):uo}var ut=[3,4,5,4,3],tf=.2,ef=.46,rf=.98,nf=Math.sqrt(3)/2;function af(o,t,e){return o*ut[2]+Math.floor((ut[2]-t)/2)+e}var Tr=[{"0,1":"x","1,1":"o","1,2":"o","2,0":"x","2,2":"x","2,4":"x","3,1":"o","3,2":"o","4,1":"x"},{"0,0":"x","0,2":"x","1,0":"o","1,3":"o","2,1":"x","2,2":"o","2,3":"x","3,0":"o","3,3":"o","4,0":"x","4,2":"x"},{"0,1":"o","1,0":"x","1,3":"x","2,0":"o","2,2":"x","2,4":"o","3,0":"x","3,3":"x","4,1":"o"},{"0,0":"o","0,2":"o","1,1":"x","1,2":"x","2,1":"o","2,3":"o","3,1":"x","3,2":"x","4,0":"o","4,2":"o"}];function Ir(o){if(!(o==null||!Number.isFinite(o)))return Math.min(1,Math.max(0,o))}function ji({size:o=34,dotSize:t=5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.35,animated:M=!0,hoverAnimated:f=!1,pattern:x="full",cellPadding:y,boxSize:_,minSize:d,opacityBase:u,opacityMid:C,opacityPeak:R}){let A=b(),{phase:w,onMouseEnter:O,onMouseLeave:S}=D({animated:!!(M&&!A),hoverAnimated:!!(f&&!A),speed:m}),N=ao({active:!A&&w!=="idle",cycleMsBase:1400,steps:Tr.length,speed:m}),L=Tr[A||w==="idle"?0:N]??Tr[0],W=y??Math.max(1,Math.floor((o-t*ut[2])/(ut[2]-1))),Y=t+W,q=Math.max(1,Y*nf-t),g=t*ut[2]+W*(ut[2]-1),B=t*ut.length+q*(ut.length-1),T=Math.max(g,B),P=Math.max(_??T,d??0),k=_!=null||d!=null,E=k&&T>0?P/T:1,I=Ir(u),X=Ir(C),J=Ir(R),so=yo(x),{resolvedColor:eo,dotFill:co}=Q(e,n),uo={width:v(g),height:v(B),"--dmx-dot-fill":co,color:eo,"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,...I!==void 0&&{"--dmx-opacity-base":I},...X!==void 0&&{"--dmx-opacity-mid":X},...J!==void 0&&{"--dmx-opacity-peak":J},...k?{transform:`scale(${E})`,transformOrigin:"center center"}:{minWidth:d,minHeight:d}},ro=h("div",{role:k?void 0:"status","aria-live":k?void 0:"polite","aria-label":k?void 0:r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",_o(s),!k&&a),style:uo,onMouseEnter:k?void 0:O,onMouseLeave:k?void 0:S,children:h("div",{style:{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:v(q),width:"100%",height:"100%"},children:ut.map((z,to)=>h("div",{style:{display:"flex",justifyContent:"center",gap:v(W)},children:Array.from({length:z}).map((lo,oo)=>{let no=L[`${to},${oo}`],mo=so.includes(af(to,z,oo)),ho=mo?no==="x"?rf:no==="o"?ef:tf:0,Jo=K(mo,ho,c,s,I,X,J);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!mo&&"dmx-inactive",Jo.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(ho,I,X,J)),"--dmx-bloom-level":Jo.level,transition:"opacity 160ms ease-out"}},`${to},${oo}`)})},to))})});return k?h("div",{role:"status","aria-live":"polite","aria-label":r,className:a,style:{display:"inline-flex",alignItems:"center",justifyContent:"center",width:v(P),height:v(P),minWidth:d==null?void 0:v(d),minHeight:d==null?void 0:v(d),overflow:"hidden"},onMouseEnter:O,onMouseLeave:S,children:ro}):ro}var at=[3,4,5,4,3],sf=.15,zi=.98,tm=Math.sqrt(3)/2;function mf(o,t,e){return o*at[2]+Math.floor((at[2]-t)/2)+e}var om=.42;function Sr(o){if(!(o==null||!Number.isFinite(o)))return Math.min(1,Math.max(0,o))}function cf(o,t){let e=at[o]??1,n=t-(e-1)/2,r=(o-2)*tm;return{angle:Math.atan2(r,n),radius:Math.sqrt(n*n+r*r)}}function Re(o,t){return Math.abs(Math.atan2(Math.sin(o-t),Math.cos(o-t)))}function lf(o,t,e){let{angle:n,radius:r}=cf(o,t);if(r<.1)return .42+Math.sin(e*Math.PI*2)*.2;let a=e*Math.PI*2,i=Math.max(0,1-Re(n,a)/om),c=Math.max(0,1-Re(n,a+Math.PI)/om),s=Math.max(0,1-Re(n,a+Math.PI/2)/.52)*.46,l=Math.max(0,1-Re(n,a+Math.PI*1.5)/.52)*.46,p=(.5+.5*Math.sin(e*Math.PI*2-r*2.7))*(r>1.3?.22:.1),m=Math.max(i,c);return m>.92?zi:Math.min(zi,sf+m*.82+s+l+p)}function em({size:o=34,dotSize:t=5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.8,animated:M=!0,hoverAnimated:f=!1,pattern:x="full",cellPadding:y,boxSize:_,minSize:d,opacityBase:u,opacityMid:C,opacityPeak:R}){let A=b(),{phase:w,onMouseEnter:O,onMouseLeave:S}=D({animated:!!(M&&!A),hoverAnimated:!!(f&&!A),speed:m}),N=G({active:!A&&w!=="idle",cycleMsBase:1650,speed:m}),L=y??Math.max(1,Math.floor((o-t*at[2])/(at[2]-1))),W=Math.max(1,(t+L)*tm-t),Y=t*at[2]+L*(at[2]-1),q=t*at.length+W*(at.length-1),g=Math.max(Y,q),B=Math.max(_??g,d??0),T=_!=null||d!=null,P=T&&g>0?B/g:1,k=Sr(u),E=Sr(C),I=Sr(R),X=A||w==="idle"?.1:N,J=yo(x),{resolvedColor:so,dotFill:eo}=Q(e,n),co={width:v(Y),height:v(q),"--dmx-dot-fill":eo,color:so,"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,...k!==void 0&&{"--dmx-opacity-base":k},...E!==void 0&&{"--dmx-opacity-mid":E},...I!==void 0&&{"--dmx-opacity-peak":I},...T?{transform:`scale(${P})`,transformOrigin:"center center"}:{minWidth:d,minHeight:d}},uo=h("div",{role:T?void 0:"status","aria-live":T?void 0:"polite","aria-label":T?void 0:r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",_o(s),!T&&a),style:co,onMouseEnter:T?void 0:O,onMouseLeave:T?void 0:S,children:h("div",{style:{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:v(W),width:"100%",height:"100%"},children:at.map((ro,z)=>h("div",{style:{display:"flex",justifyContent:"center",gap:v(L)},children:Array.from({length:ro}).map((to,lo)=>{let oo=J.includes(mf(z,ro,lo)),no=oo?lf(z,lo,X):0,mo=K(oo,no,c,s,k,E,I);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!oo&&"dmx-inactive",mo.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(no,k,E,I)),"--dmx-bloom-level":mo.level}},`${z},${lo}`)})},z))})});return T?h("div",{role:"status","aria-live":"polite","aria-label":r,className:a,style:{display:"inline-flex",alignItems:"center",justifyContent:"center",width:v(B),height:v(B),minWidth:d==null?void 0:v(d),minHeight:d==null?void 0:v(d),overflow:"hidden"},onMouseEnter:O,onMouseLeave:S,children:uo}):uo}var st=[3,4,5,4,3],pf=.09,df=.98,nm=Math.sqrt(3)/2;function uf(o,t,e){return o*st[2]+Math.floor((st[2]-t)/2)+e}function Rr(o){if(!(o==null||!Number.isFinite(o)))return Math.min(1,Math.max(0,o))}function xf(o,t){let e=st[o]??1,n=t-(e-1)/2,r=(o-2)*nm;return{x:n,y:r,angle:Math.atan2(r,n),radius:Math.sqrt(n*n+r*r)}}function rm(o,t){let e=(o%1+1)%1,n=Math.min(e,1-e);return Math.max(0,1-n/t)}function ff(o,t,e){let{x:n,y:r,radius:a}=xf(o,t),i=Math.sin(e*Math.PI*2)*1.15,c=Math.abs(i-n*.88-r*.16),s=Math.max(0,1-c/.78),l=rm(e+n*.12-r*.045+a*.07,.16),p=rm(e+.34+n*.09+r*.035+a*.05,.2)*.34,m=Math.max(0,1-Math.abs(Math.cos(e*Math.PI*2)*1.18-r*1.25)/1.1)*.18,M=(.5+.5*Math.sin(e*Math.PI*2-a*1.9))*(a>1.35?.16:.06),f=a<.1?.34+Math.sin(e*Math.PI*2)*.1:0;return Math.min(df,pf+s*.72+l*.38+p+m+M+f)}function am({size:o=34,dotSize:t=5,color:e="currentColor",colorPreset:n,ariaLabel:r="Loading",className:a,muted:i=!1,bloom:c=!1,halo:s=0,dotClassName:l,dotShape:p="circle",speed:m=1.55,animated:M=!0,hoverAnimated:f=!1,pattern:x="full",cellPadding:y,boxSize:_,minSize:d,opacityBase:u,opacityMid:C,opacityPeak:R}){let A=b(),{phase:w,onMouseEnter:O,onMouseLeave:S}=D({animated:!!(M&&!A),hoverAnimated:!!(f&&!A),speed:m}),N=G({active:!A&&w!=="idle",cycleMsBase:1850,speed:m}),L=y??Math.max(1,Math.floor((o-t*st[2])/(st[2]-1))),W=Math.max(1,(t+L)*nm-t),Y=t*st[2]+L*(st[2]-1),q=t*st.length+W*(st.length-1),g=Math.max(Y,q),B=Math.max(_??g,d??0),T=_!=null||d!=null,P=T&&g>0?B/g:1,k=Rr(u),E=Rr(C),I=Rr(R),X=A||w==="idle"?.14:N,J=yo(x),{resolvedColor:so,dotFill:eo}=Q(e,n),co={width:v(Y),height:v(q),"--dmx-dot-fill":eo,color:so,"--dmx-dot-size":`${t}px`,"--dmx-halo-level":s,...k!==void 0&&{"--dmx-opacity-base":k},...E!==void 0&&{"--dmx-opacity-mid":E},...I!==void 0&&{"--dmx-opacity-peak":I},...T?{transform:`scale(${P})`,transformOrigin:"center center"}:{minWidth:d,minHeight:d}},uo=h("div",{role:T?void 0:"status","aria-live":T?void 0:"polite","aria-label":T?void 0:r,className:H("dmx-root",`dmx-dot-shape-${p}`,i&&"dmx-muted",V(c,s)&&"dmx-bloom",_o(s),!T&&a),style:co,onMouseEnter:T?void 0:O,onMouseLeave:T?void 0:S,children:h("div",{style:{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:v(W),width:"100%",height:"100%"},children:st.map((ro,z)=>h("div",{style:{display:"flex",justifyContent:"center",gap:v(L)},children:Array.from({length:ro}).map((to,lo)=>{let oo=J.includes(uf(z,ro,lo)),no=oo?ff(z,lo,X):0,mo=K(oo,no,c,s,k,E,I);return h("span",{"aria-hidden":"true",className:H("dmx-dot",!oo&&"dmx-inactive",mo.bloomDot&&"dmx-bloom-dot",l),style:{width:v(t),height:v(t),opacity:j(Z(no,k,E,I)),"--dmx-bloom-level":mo.level}},`${z},${lo}`)})},z))})});return T?h("div",{role:"status","aria-live":"polite","aria-label":r,className:a,style:{display:"inline-flex",alignItems:"center",justifyContent:"center",width:v(B),height:v(B),minWidth:d==null?void 0:v(d),minHeight:d==null?void 0:v(d),overflow:"hidden"},onMouseEnter:O,onMouseLeave:S,children:uo}):uo}var hf=({isActive:o,index:t,reducedMotion:e,phase:n})=>{if(!o)return{className:"dmx-inactive"};let r=In(t),a=Tn(t),i={"--dmx-spiral-order":r};return e||n==="idle"?{style:{...i,opacity:So(a)}}:{className:"dmx-spiral-snake-3",style:i}};function sm({speed:o=1.15,pattern:t="full",dotShape:e="circle",animated:n=!0,hoverAnimated:r=!1,...a}){let i=b(),{phase:c,onMouseEnter:s,onMouseLeave:l}=D({animated:!!(n&&!i),hoverAnimated:!!(r&&!i),speed:o});return h(ct,{...a,size:a.size??24,dotSize:a.dotSize??6,speed:o,pattern:t,dotShape:e,animated:n,phase:c,onMouseEnter:s,onMouseLeave:l,reducedMotion:i,animationResolver:hf})}var im=_t("Dotm3x3_2","tr-bl");var mm=_t("Dotm3x3_3","tl-br");var cm=_t("Dotm3x3_4","br-tl");var lm=_t("Dotm3x3_5","bl-tr");var _f=({isActive:o,manhattanDistance:t,reducedMotion:e,phase:n})=>{if(!o)return{className:"dmx-inactive"};let r=Math.max(0,Math.min(2,t)),a={"--dmx-center-ripple-ring":r};return e||n==="idle"?{style:{...a,opacity:.06+(1-r/2)*.82}}:{className:"dmx-center-ripple-3",style:a}},pm=bo("Dotm3x3_6",_f,1.75);var Mf=({isActive:o,col:t,reducedMotion:e,phase:n})=>{if(!o)return{className:"dmx-inactive"};let r=gn(t),a={"--dmx-path":r};return e||n==="idle"?{style:{...a,opacity:So(r)}}:{className:"dmx-path-3",style:a}},dm=bo("Dotm3x3_7",Mf,1.75);var yf=({isActive:o,row:t,reducedMotion:e,phase:n})=>{if(!o)return{className:"dmx-inactive"};let r=On(t),a={"--dmx-path":r};return e||n==="idle"?{style:{...a,opacity:So(r)}}:{className:"dmx-path-3",style:a}},um=bo("Dotm3x3_8",yf,1.75);var vf=({isActive:o,index:t,reducedMotion:e,phase:n})=>{if(!o)return{className:"dmx-inactive"};let r=Bn(t),a=Hn(t),i={"--dmx-snake-order":r,"--dmx-path":a};return e||n==="idle"?{style:{...i,opacity:So(a)}}:{className:"dmx-snake-path-3",style:i}},xm=bo("Dotm3x3_9",vf,1.75);var Pf=({isActive:o,index:t,row:e,col:n,reducedMotion:r,phase:a})=>{if(!o)return{className:"dmx-inactive"};if(he(e,n))return r||a==="idle"?{style:{opacity:.2}}:{className:"dmx-core-pulse-3"};let i=fe(t),c=Rn(t),s={"--dmx-frame-order":i,"--dmx-path":c};return r||a==="idle"?{style:{...s,opacity:So(c)}}:{className:"dmx-frame-chase-3",style:s}},fm=bo("Dotm3x3_10",Pf,1.75);var hm=.06,Cf=.88,bf=2700,Oe=.52,Or=.34,Df="opacity 120ms linear";function Af(o){let t=Math.min(1,Math.max(0,o));return t*t*(3-2*t)}function _m(o,t){return o.has(t)?1:0}var gr=[new Set([po(0,0),po(0,2),po(2,0),po(2,2)]),new Set([po(0,1),po(1,0),po(1,1),po(1,2),po(2,1)]),new Set(Array.from({length:9},(o,t)=>t)),new Set([po(1,1)]),new Set([po(0,0),po(0,1),po(0,2),po(1,0),po(1,2),po(2,0),po(2,1),po(2,2)]),new Set([po(0,0),po(0,2),po(1,1),po(2,0),po(2,2)]),new Set([po(0,1),po(1,0),po(1,2),po(2,1)])];function Ef(o,t){let e=Oe,n=Oe+Or;if(o<e+t*Or)return 0;if(o>=n)return 1;let r=n-e,a=(o-e-t*Or)/(r*(1-t*.85));return Af(a)}function Mm({speed:o=1.25,pattern:t="full",dotShape:e="circle",animated:n=!0,hoverAnimated:r=!1,...a}){let i=b(),{phase:c,onMouseEnter:s,onMouseLeave:l}=D({animated:!!(n&&!i),hoverAnimated:!!(r&&!i),speed:o}),p=G({active:!i&&c!=="idle",cycleMsBase:bf,speed:o}),m=$(()=>{let M=gr.length,f=p*M,x=Math.floor(f)%M,y=(x+1)%M,_=f-Math.floor(f),d=gr[x],u=gr[y];return({isActive:C,index:R,row:A,col:w,reducedMotion:O,phase:S})=>{if(!C)return{className:"dmx-inactive"};let N=(A+w)/4,L=Ef(_,N),W=_m(d,R)*(1-L)+_m(u,R)*L;if(_<Oe&&W>.01){let q=.78+.22*Math.sin(_/Oe*Math.PI);W*=q}let Y=hm+W*(Cf-hm);return O||S==="idle"?{style:{opacity:Y}}:{style:{opacity:Y,transition:Df}}}},[p]);return h(ct,{...a,size:a.size??24,dotSize:a.dotSize??6,speed:o,pattern:t,dotShape:e,animated:n,phase:c,onMouseEnter:s,onMouseLeave:l,reducedMotion:i,animationResolver:m})}var Tf=({isActive:o,distanceFromCenter:t,reducedMotion:e,phase:n})=>{if(!o)return{className:"dmx-inactive"};let r=Math.max(0,Math.min(2,Math.round(t))),a={"--dmx-distance":t};return e||n==="idle"?{style:{...a,opacity:.06+(1-r/2)*.82}}:{className:"dmx-distance-ripple-3",style:a}},ym=bo("Dotm3x3_12",Tf,1.75);var If=({isActive:o,col:t,reducedMotion:e,phase:n})=>{if(!o)return{className:"dmx-inactive"};let r=Nn(t),a={"--dmx-path":r};return e||n==="idle"?{style:{...a,opacity:So(r)}}:{className:"dmx-path-3",style:a}},vm=bo("Dotm3x3_13",If,1.75);var Nr=.06,Pm=[.92,.52,.24],ge=8;function Cm({speed:o=1.6,pattern:t="full",dotShape:e="circle",animated:n=!0,hoverAnimated:r=!1,...a}){let i=b(),{phase:c,onMouseEnter:s,onMouseLeave:l}=D({animated:!!(n&&!i),hoverAnimated:!!(r&&!i),speed:o}),p=ao({active:!i&&c!=="idle",cycleMsBase:1150,steps:ge,speed:o}),m=$(()=>{let M=p%ge;return({isActive:f,index:x,row:y,col:_,reducedMotion:d,phase:u})=>{if(!f)return{className:"dmx-inactive"};if(he(y,_))return{style:{opacity:d||u==="idle"?.18:.1+M%2*.08}};let C=fe(x);if(C<0)return{style:{opacity:Nr}};let R=(M-C+ge)%ge,A=Nr;for(let w=0;w<Pm.length;w+=1)if(R===w){A=Nr+Pm[w]*.82;break}return d||u==="idle"?{style:{opacity:A}}:{style:{opacity:A}}}},[p]);return h(ct,{...a,size:a.size??24,dotSize:a.dotSize??6,speed:o,pattern:t,dotShape:e,animated:n,phase:c,onMouseEnter:s,onMouseLeave:l,reducedMotion:i,animationResolver:m})}var Sf=({isActive:o,manhattanDistance:t,reducedMotion:e,phase:n})=>{if(!o)return{className:"dmx-inactive"};let r=Math.max(0,Math.min(2,t)),a={"--dmx-ripple-ring":r,"--dmx-ripple-parity":r%2};return e||n==="idle"?{style:{...a,opacity:.06+(1-r/2)*.82}}:{className:"dmx-ripple-echo-3",style:a}},bm=bo("Dotm3x3_15",Sf,1.75);var Rf=[1,0,1,0,0,0,0,1,0],Dm=zo("Dotm3x3_16",Rf);var Of=[0,0,1,0,1,0,1,0,0],Am=zo("Dotm3x3_18",Of);var gf=[0,1,0,0,1,1,0,1,0],Em=zo("Dotm3x3_19",gf);var Nf=[1,1,0,1,0,0,1,0,0],Tm=zo("Dotm3x3_20",Nf);var Lf=[1,0,0,1,1,0,1,0,0],Im=zo("Dotm3x3_21",Lf);var Ne=[{id:"dotm-square-1",title:"Neon Drift",Component:wn},{id:"dotm-square-2",title:"Pulse Ladder",Component:Gn},{id:"dotm-square-3",title:"Core Spiral",Component:Wn},{id:"dotm-square-4",title:"Twin Orbit",Component:Fn},{id:"dotm-square-5",title:"Prism Sweep",Component:$n},{id:"dotm-square-6",title:"Flux Columns",Component:Un},{id:"dotm-square-7",title:"Block Drop",Component:qn},{id:"dotm-square-8",title:"Strobe Stack",Component:Zn},{id:"dotm-square-9",title:"Glyph Pulse",Component:ea},{id:"dotm-square-10",title:"CRT Glide",Component:na},{id:"dotm-square-11",title:"Echo Ring",Component:aa},{id:"dotm-square-12",title:"Origin Wave",Component:ia},{id:"dotm-square-13",title:"Core Rotor",Component:la},{id:"dotm-square-14",title:"Prism Bloom",Component:ua},{id:"dotm-square-15",title:"Helix Glow",Component:xa},{id:"dotm-square-16",title:"Helix Core",Component:ha},{id:"dotm-square-17",title:"Half Helix",Component:Ma},{id:"dotm-square-18",title:"Sound Bars",Component:ya},{id:"dotm-square-19",title:"Infinity Run",Component:ba},{id:"dotm-square-20",title:"Mobius Run",Component:Ta},{id:"dotm-circular-1",title:"Halo Drift",Component:Sa},{id:"dotm-circular-2",title:"Tri Orbit",Component:Oa},{id:"dotm-circular-3",title:"Plasma Veil",Component:Ha},{id:"dotm-circular-4",title:"Radar Arc",Component:wa},{id:"dotm-circular-5",title:"Nova Wheel",Component:ka},{id:"dotm-circular-6",title:"Phase Orb",Component:Ga},{id:"dotm-circular-7",title:"Gate Shift",Component:Fa},{id:"dotm-circular-8",title:"Heart Pulse",Component:$a},{id:"dotm-circular-9",title:"Star Compass",Component:Xa},{id:"dotm-circular-10",title:"Binary Bloom",Component:qa},{id:"dotm-circular-11",title:"Lunar Breathe",Component:Za},{id:"dotm-circular-12",title:"Arc Beacon",Component:Ja},{id:"dotm-circular-13",title:"Twin Helix",Component:za},{id:"dotm-circular-14",title:"Rung Shift",Component:ts},{id:"dotm-circular-15",title:"Glyph Cluster",Component:es},{id:"dotm-circular-16",title:"Rail Scan",Component:ns},{id:"dotm-circular-17",title:"Checker Shift",Component:ss},{id:"dotm-circular-18",title:"Pulse Pair",Component:is},{id:"dotm-circular-19",title:"Orbit Cell",Component:ms},{id:"dotm-circular-20",title:"Glyph Cycle",Component:cs},{id:"dotm-triangle-1",title:"Core Spokes",Component:ds},{id:"dotm-triangle-2",title:"Altitude Wave",Component:_s},{id:"dotm-triangle-3",title:"Corner Bounce",Component:Cs},{id:"dotm-triangle-4",title:"Vertex Chase",Component:Ds},{id:"dotm-triangle-5",title:"Row Sweep",Component:Ts},{id:"dotm-triangle-6",title:"Braille Beat",Component:Bs},{id:"dotm-triangle-7",title:"Oblique Weave",Component:ks},{id:"dotm-triangle-8",title:"Wing Metronome",Component:Gs},{id:"dotm-triangle-9",title:"Corona Tier",Component:Xs},{id:"dotm-triangle-10",title:"Column Rake",Component:Ks},{id:"dotm-triangle-11",title:"Shelf Descent",Component:Js},{id:"dotm-triangle-12",title:"Skew Drift",Component:ti},{id:"dotm-triangle-13",title:"Serpent Zip",Component:ni},{id:"dotm-triangle-14",title:"Pillar Sweep",Component:mi},{id:"dotm-triangle-15",title:"Tripod Handoff",Component:pi},{id:"dotm-triangle-16",title:"Updraft",Component:fi},{id:"dotm-triangle-17",title:"Infinity Trace",Component:Mi},{id:"dotm-triangle-18",title:"Hollow Shell",Component:vi},{id:"dotm-triangle-19",title:"Pivot Ray",Component:Ei},{id:"dotm-triangle-20",title:"Twin Perimeter",Component:Oi},{id:"dotm-hex-1",title:"Hex Orbit",Component:Hi},{id:"dotm-hex-2",title:"Prism Bloom",Component:ki},{id:"dotm-hex-3",title:"Honey Gate",Component:Wi},{id:"dotm-hex-4",title:"Vertex Relay",Component:Ui},{id:"dotm-hex-5",title:"Spiral Lattice",Component:Ki},{id:"dotm-hex-6",title:"Chevron March",Component:Qi},{id:"dotm-hex-7",title:"Hourglass Flip",Component:Ji},{id:"dotm-hex-8",title:"Glyph Flip",Component:ji},{id:"dotm-hex-9",title:"Petal Shimmer",Component:em},{id:"dotm-hex-10",title:"Liquid Vortex",Component:am},{id:"dotm-3x3-1",title:"Square Spiral",Component:sm},{id:"dotm-3x3-2",title:"Drift TR",Component:im},{id:"dotm-3x3-3",title:"Drift TL",Component:mm},{id:"dotm-3x3-4",title:"Drift BR",Component:cm},{id:"dotm-3x3-5",title:"Drift BL",Component:lm},{id:"dotm-3x3-6",title:"Core Echo",Component:pm},{id:"dotm-3x3-7",title:"Column Flux",Component:dm},{id:"dotm-3x3-8",title:"Row Sweep",Component:um},{id:"dotm-3x3-9",title:"Serpent",Component:xm},{id:"dotm-3x3-10",title:"Frame Chase",Component:fm},{id:"dotm-3x3-11",title:"Glyph Pulse",Component:Mm},{id:"dotm-3x3-12",title:"Drop Ripple",Component:ym},{id:"dotm-3x3-13",title:"Right Surge",Component:vm},{id:"dotm-3x3-14",title:"Comet Trail",Component:Cm},{id:"dotm-3x3-15",title:"Echo Rings",Component:bm},{id:"dotm-3x3-16",title:"Smiley Spin",Component:Dm},{id:"dotm-3x3-18",title:"Check Spin",Component:Am},{id:"dotm-3x3-19",title:"Arrow Spin",Component:Em},{id:"dotm-3x3-20",title:"Corner Spin",Component:Tm},{id:"dotm-3x3-21",title:"Play Spin",Component:Im}];var Sm=`
.dmx-root {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  vertical-align: middle;
  /* One base loop at speed=1; --dmx-speed from JS scales inversely with the speed prop */
  --dmx-cycle: 1500ms;
  /* Rest / mid / bright \u2014 override via opacityBase, opacityMid, opacityPeak on the component */
  --dmx-opacity-base: 0.16;
  --dmx-opacity-mid: 0.32;
  --dmx-opacity-peak: 1;
  --dmx-halo-level: 0;
}

.dmx-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  grid-template-rows: repeat(5, minmax(0, 1fr));
}

.dmx-dot {
  border-radius: 999px;
  clip-path: none;
  display: block;
  background: var(--dmx-dot-fill, currentColor);
  /* Matches prior 0.24 with default base/mid */
  opacity: calc(0.5 * (var(--dmx-opacity-base) + var(--dmx-opacity-mid)));
  --dmx-bloom-level: 0;
  transform-origin: center;
  transform: none;
  will-change: opacity;
}

.dmx-root.dmx-dot-shape-circle .dmx-dot {
  border-radius: 999px;
  clip-path: none;
  -webkit-mask: none;
  mask: none;
}

.dmx-root.dmx-dot-shape-square .dmx-dot {
  border-radius: 0;
  clip-path: none;
  -webkit-mask: none;
  mask: none;
}

.dmx-root.dmx-dot-shape-diamond .dmx-dot {
  border-radius: 0;
  clip-path: none;
  -webkit-mask: none;
  mask: none;
  transform: rotate(45deg) scale(0.7071067812);
}

.dmx-root.dmx-dot-shape-hearts .dmx-dot {
  position: relative;
  border-radius: 0;
  clip-path: none;
  transform: none;
  background: none;
  -webkit-mask: none;
  mask: none;
}

.dmx-root.dmx-dot-shape-hearts .dmx-dot::before {
  content: "";
  position: absolute;
  inset: 0;
  background: var(--dmx-dot-fill, currentColor);
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath fill='black' d='m8.593.827c-1.008.012-1.953.464-2.593,1.227-.641-.762-1.586-1.214-2.598-1.227C1.519.839-.007,2.378,0,4.257,0,8.362,4.201,10.875,5.488,11.547h0c.16.084.336.125.511.125s.352-.042.511-.125c1.287-.672,5.489-3.184,5.489-7.289.007-1.88-1.519-3.42-3.407-3.431Z'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath fill='black' d='m8.593.827c-1.008.012-1.953.464-2.593,1.227-.641-.762-1.586-1.214-2.598-1.227C1.519.839-.007,2.378,0,4.257,0,8.362,4.201,10.875,5.488,11.547h0c.16.084.336.125.511.125s.352-.042.511-.125c1.287-.672,5.489-3.184,5.489-7.289.007-1.88-1.519-3.42-3.407-3.431Z'/%3E%3C/svg%3E");
  -webkit-mask-position: center;
  mask-position: center;
  -webkit-mask-size: 100% 100%;
  mask-size: 100% 100%;
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
}

.dmx-bloom .dmx-dot {
  filter:
    drop-shadow(
      0 0
      calc(
        var(--dmx-dot-size, 3px) * 0.75 *
          max(var(--dmx-bloom-level, 0), var(--dmx-halo-level, 0))
      )
      currentColor
    )
    drop-shadow(
      0 0
      calc(
        var(--dmx-dot-size, 3px) * 1.35 *
          max(var(--dmx-bloom-level, 0), var(--dmx-halo-level, 0))
      )
      currentColor
    );
  will-change: opacity, filter;
}

/* Halo: modestly wider falloff than selective bloom (same --dmx-bloom-level on each dot). */
.dmx-root.dmx-bloom-halo.dmx-bloom .dmx-dot {
  filter:
    drop-shadow(
      0 0
      calc(
        var(--dmx-dot-size, 3px) * 0.92 *
          max(var(--dmx-bloom-level, 0), var(--dmx-halo-level, 0))
      )
      currentColor
    )
    drop-shadow(
      0 0
      calc(
        var(--dmx-dot-size, 3px) * 1.62 *
          max(var(--dmx-bloom-level, 0), var(--dmx-halo-level, 0))
      )
      currentColor
    )
    drop-shadow(
      0 0
      calc(
        var(--dmx-dot-size, 3px) * 2.55 *
          max(var(--dmx-bloom-level, 0), var(--dmx-halo-level, 0))
      )
      currentColor
    );
  will-change: opacity, filter;
}

/* Bloom strength comes from inline --dmx-bloom-level (see opacityToBloomLevel). */

.dmx-muted .dmx-dot {
  opacity: calc(0.44 * var(--dmx-opacity-mid));
  --dmx-bloom-level: 0;
}

/* Inactive off-cells (Base also sets inline opacity/animation:none so keyframes cannot win). */
.dmx-dot.dmx-inactive {
  opacity: 0 !important;
  --dmx-bloom-level: 0;
  animation: none !important;
  visibility: hidden;
  pointer-events: none;
  will-change: auto;
  filter: none;
}

.dmx-ripple {
  animation: dmx-ripple calc(var(--dmx-cycle) * var(--dmx-speed, 1)) cubic-bezier(0.42, 0, 0.58, 1)
    infinite;
  animation-delay: calc(var(--dmx-ripple-ring, 0) * 0.2333 * var(--dmx-cycle) * var(--dmx-speed, 1));
  will-change: opacity;
}

.dmx-ripple-echo {
  animation: dmx-ripple-echo calc(var(--dmx-cycle) * var(--dmx-speed, 1)) ease-in-out infinite;
  animation-delay: calc(
    (var(--dmx-ripple-ring, 0) * 0.14 + var(--dmx-ripple-parity, 0) * 0.03) *
      var(--dmx-cycle) *
      var(--dmx-speed, 1)
  );
  will-change: opacity;
}

.dmx-center-origin-ripple {
  animation: dmx-center-origin-ripple calc(var(--dmx-cycle) * var(--dmx-speed, 1)) ease-in-out infinite;
  animation-delay: calc(
    var(--dmx-center-ripple-ring, 0) * 0.16 * var(--dmx-cycle) * var(--dmx-speed, 1)
  );
  will-change: opacity;
}

.dmx-collapse {
  animation: dmx-collapse calc(var(--dmx-cycle) * 0.2 * var(--dmx-speed, 1)) ease-in forwards;
  animation-delay: calc(
    (4 - var(--dmx-manhattan, 0)) * 0.032 * var(--dmx-cycle) * var(--dmx-speed, 1)
  );
}

.dmx-hover-ripple {
  animation: dmx-hover-ripple calc(var(--dmx-cycle) * var(--dmx-speed, 1)) ease-in-out infinite;
  animation-delay: calc(var(--dmx-distance, 0) * 0.127 * var(--dmx-cycle) * var(--dmx-speed, 1));
}

.dmx-path {
  animation: dmx-ripple calc(var(--dmx-cycle) * var(--dmx-speed, 1)) cubic-bezier(0.42, 0, 0.58, 1)
    infinite;
  animation-delay: calc(var(--dmx-path, 0) * 0.2333 * var(--dmx-cycle) * var(--dmx-speed, 1));
  will-change: opacity;
}

.dmx-root.dmx-matrix-3 {
  --dmx-cycle: 1500ms;
}

.dmx-path-3 {
  animation: dmx-ripple-3 calc(0.68 * var(--dmx-cycle) * var(--dmx-speed, 1)) cubic-bezier(0.42, 0, 0.58, 1)
    infinite;
  animation-delay: calc(var(--dmx-path, 0) * 0.19 * var(--dmx-cycle) * var(--dmx-speed, 1));
  will-change: opacity;
}

.dmx-diagonal-alt-sweep {
  animation: dmx-diagonal-alt-sweep calc(var(--dmx-cycle) * var(--dmx-speed, 1)) linear infinite;
  animation-delay: calc(
    (var(--dmx-path, 0) * 0.2 + var(--dmx-diagonal-parity, 0) * 0.5) *
      var(--dmx-cycle) *
      var(--dmx-speed, 1)
  );
  will-change: opacity;
}

.dmx-spiral-snake {
  animation: dmx-spiral-snake calc(var(--dmx-cycle) * var(--dmx-speed, 1)) linear infinite;
  animation-delay: calc(var(--dmx-spiral-order, 0) * 0.04 * var(--dmx-cycle) * var(--dmx-speed, 1));
  will-change: opacity;
}

.dmx-spiral-snake-3 {
  animation: dmx-spiral-snake calc(0.78 * var(--dmx-cycle) * var(--dmx-speed, 1)) linear infinite;
  animation-delay: calc(var(--dmx-spiral-order, 0) * 0.038 * var(--dmx-cycle) * var(--dmx-speed, 1));
  will-change: opacity;
}

.dmx-center-ripple-3 {
  animation: dmx-center-origin-ripple calc(0.82 * var(--dmx-cycle) * var(--dmx-speed, 1)) ease-in-out infinite;
  animation-delay: calc(
    var(--dmx-center-ripple-ring, 0) * 0.11 * var(--dmx-cycle) * var(--dmx-speed, 1)
  );
  will-change: opacity;
}

.dmx-snake-path-3 {
  animation: dmx-ripple-3 calc(1.04 * var(--dmx-cycle) * var(--dmx-speed, 1)) cubic-bezier(0.42, 0, 0.58, 1)
    infinite;
  animation-delay: calc(var(--dmx-snake-order, 0) * 0.085 * var(--dmx-cycle) * var(--dmx-speed, 1));
  will-change: opacity;
}

.dmx-frame-chase-3 {
  animation: dmx-ripple-3 calc(0.98 * var(--dmx-cycle) * var(--dmx-speed, 1)) cubic-bezier(0.42, 0, 0.58, 1)
    infinite;
  animation-delay: calc(var(--dmx-frame-order, 0) * 0.09 * var(--dmx-cycle) * var(--dmx-speed, 1));
  will-change: opacity;
}

.dmx-core-pulse-3 {
  animation: dmx-ripple-3 calc(0.46 * var(--dmx-cycle) * var(--dmx-speed, 1)) cubic-bezier(0.42, 0, 0.58, 1)
    infinite;
  will-change: opacity;
}

.dmx-distance-ripple-3 {
  animation: dmx-ripple-3 calc(1.3 * var(--dmx-cycle) * var(--dmx-speed, 1)) ease-out infinite;
  animation-delay: calc(var(--dmx-distance, 0) * 0.13 * var(--dmx-cycle) * var(--dmx-speed, 1));
  will-change: opacity;
}

.dmx-ripple-echo-3 {
  animation: dmx-ripple-echo calc(1.06 * var(--dmx-cycle) * var(--dmx-speed, 1)) ease-in-out infinite;
  animation-delay: calc(
    (var(--dmx-ripple-ring, 0) * 0.1 + var(--dmx-ripple-parity, 0) * 0.02) *
      var(--dmx-cycle) *
      var(--dmx-speed, 1)
  );
  will-change: opacity;
}

.dmx-diagonal-snake {
  animation: dmx-diagonal-snake calc(var(--dmx-cycle) * var(--dmx-speed, 1)) linear infinite;
  animation-delay: calc(
    var(--dmx-diagonal-snake-order, 0) * 0.04 * var(--dmx-cycle) * var(--dmx-speed, 1)
  );
  will-change: opacity;
}

.dmx-outer-snake {
  animation: dmx-ring-snake calc(var(--dmx-cycle) * var(--dmx-speed, 1)) linear infinite;
  animation-delay: calc(var(--dmx-outer-order, 0) * 0.0625 * var(--dmx-cycle) * var(--dmx-speed, 1));
  will-change: opacity;
}

.dmx-middle-snake {
  animation: dmx-ring-snake calc(var(--dmx-cycle) * var(--dmx-speed, 1)) linear infinite;
  animation-delay: calc(var(--dmx-middle-order, 0) * 0.125 * var(--dmx-cycle) * var(--dmx-speed, 1));
  will-change: opacity;
}

@keyframes dmx-ripple {
  0%,
  100% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  50% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }
}

@keyframes dmx-ripple-3 {
  0%,
  100% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  3% {
    opacity: calc(0.62 * var(--dmx-opacity-mid) + 0.38 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  6% {
    opacity: calc(0.35 * var(--dmx-opacity-peak) + 0.65 * var(--dmx-opacity-mid));
    --dmx-bloom-level: 0.35;
  }

  10% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  14% {
    opacity: calc(0.35 * var(--dmx-opacity-peak) + 0.65 * var(--dmx-opacity-mid));
    --dmx-bloom-level: 0.35;
  }

  17% {
    opacity: calc(0.62 * var(--dmx-opacity-mid) + 0.38 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  20% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }
}

@keyframes dmx-ripple-echo {
  0%,
  100% {
    opacity: calc(0.625 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  28% {
    opacity: calc(0.98 * var(--dmx-opacity-peak));
    --dmx-bloom-level: 0.9;
  }

  56% {
    opacity: var(--dmx-opacity-mid);
    --dmx-bloom-level: 0;
  }

  78% {
    opacity: calc(0.68 * var(--dmx-opacity-peak) + 0.32 * var(--dmx-opacity-mid));
    --dmx-bloom-level: 0;
  }
}

@keyframes dmx-center-origin-ripple {
  0%,
  100% {
    opacity: calc(0.625 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  34% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  60% {
    opacity: calc(0.5 * (var(--dmx-opacity-base) + var(--dmx-opacity-mid)));
    --dmx-bloom-level: 0;
  }
}

@keyframes dmx-collapse {
  0% {
    opacity: calc(0.95 * var(--dmx-opacity-peak) + 0.05 * var(--dmx-opacity-mid));
    --dmx-bloom-level: 0.75;
  }

  100% {
    opacity: calc(0.375 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }
}

@keyframes dmx-hover-ripple {
  0% {
    opacity: calc(0.5 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  45% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  100% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }
}

@keyframes dmx-diagonal-alt-sweep {
  0%,
  100% {
    opacity: calc(0.5 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  14% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  30% {
    opacity: calc(0.75 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }
}

@keyframes dmx-spiral-snake {
  0%,
  100% {
    opacity: calc(0.5 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  8% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  16% {
    opacity: calc(0.5 * var(--dmx-opacity-peak) + 0.4 * var(--dmx-opacity-mid) + 0.1 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  24% {
    opacity: calc(0.25 * var(--dmx-opacity-peak) + 0.45 * var(--dmx-opacity-mid) + 0.3 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  32% {
    opacity: calc(0.5 * var(--dmx-opacity-mid) + 0.5 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  40% {
    opacity: calc(0.75 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }
}

@keyframes dmx-diagonal-snake {
  0%,
  100% {
    opacity: calc(0.5 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  8% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  16% {
    opacity: calc(0.5 * var(--dmx-opacity-peak) + 0.4 * var(--dmx-opacity-mid) + 0.1 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  24% {
    opacity: calc(0.25 * var(--dmx-opacity-peak) + 0.45 * var(--dmx-opacity-mid) + 0.3 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  32% {
    opacity: calc(0.5 * var(--dmx-opacity-mid) + 0.5 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  40% {
    opacity: calc(0.75 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }
}

@keyframes dmx-ring-snake {
  0%,
  100% {
    opacity: calc(0.5 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  10% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  20% {
    opacity: calc(0.45 * var(--dmx-opacity-peak) + 0.45 * var(--dmx-opacity-mid) + 0.1 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  30% {
    opacity: calc(0.2 * var(--dmx-opacity-peak) + 0.4 * var(--dmx-opacity-mid) + 0.4 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  40% {
    opacity: calc(0.875 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }
}

.dmx-square9-bit {
  animation-duration: calc(5200ms * var(--dmx-speed, 1));
  animation-timing-function: steps(52, end);
  animation-iteration-count: infinite;
  will-change: opacity;
}

.dmx-square9-d1 {
  animation-name: dmx-square9-d1;
}

.dmx-square9-d2 {
  animation-name: dmx-square9-d2;
}

.dmx-square9-d3 {
  animation-name: dmx-square9-d3;
}

.dmx-square9-d4 {
  animation-name: dmx-square9-d4;
}

.dmx-square9-d5 {
  animation-name: dmx-square9-d5;
}

.dmx-square9-d6 {
  animation-name: dmx-square9-d6;
}

@keyframes dmx-square9-d1 {
  0%,
  3.846154% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  3.846154%,
  30.769231% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  30.769231%,
  46.153846% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  46.153846%,
  50% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  50%,
  53.846154% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  53.846154%,
  57.692308% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  57.692308%,
  65.384615% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  65.384615%,
  71.153846% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  71.153846%,
  80.769231% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  80.769231%,
  84.615385% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  84.615385%,
  88.461538% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  88.461538%,
  92.307692% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  92.307692%,
  100% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }
}

@keyframes dmx-square9-d2 {
  0%,
  5.769231% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  5.769231%,
  25% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  25%,
  30.769231% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  30.769231%,
  36.538462% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  36.538462%,
  50% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  50%,
  53.846154% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  53.846154%,
  57.692308% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  57.692308%,
  61.538462% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  61.538462%,
  65.384615% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  65.384615%,
  76.923077% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  76.923077%,
  80.769231% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  80.769231%,
  84.615385% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  84.615385%,
  88.461538% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  88.461538%,
  92.307692% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  92.307692%,
  100% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }
}

@keyframes dmx-square9-d3 {
  0%,
  7.692308% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  7.692308%,
  25% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  25%,
  36.538462% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  36.538462%,
  42.307692% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  42.307692%,
  46.153846% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  46.153846%,
  50% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  50%,
  53.846154% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  53.846154%,
  57.692308% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  57.692308%,
  71.153846% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  71.153846%,
  76.923077% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  76.923077%,
  80.769231% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  80.769231%,
  84.615385% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  84.615385%,
  88.461538% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  88.461538%,
  92.307692% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  92.307692%,
  100% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }
}

@keyframes dmx-square9-d4 {
  0%,
  13.461538% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  13.461538%,
  30.769231% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  30.769231%,
  50% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  50%,
  53.846154% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  53.846154%,
  57.692308% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  57.692308%,
  61.538462% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  61.538462%,
  65.384615% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  65.384615%,
  71.153846% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  71.153846%,
  84.615385% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  84.615385%,
  88.461538% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  88.461538%,
  92.307692% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  92.307692%,
  96.153846% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  96.153846%,
  100% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }
}

@keyframes dmx-square9-d5 {
  0%,
  15.384615% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  15.384615%,
  25% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  25%,
  30.769231% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  30.769231%,
  36.538462% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  36.538462%,
  46.153846% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  46.153846%,
  50% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  50%,
  53.846154% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  53.846154%,
  57.692308% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  57.692308%,
  65.384615% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  65.384615%,
  76.923077% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  76.923077%,
  84.615385% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  84.615385%,
  88.461538% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  88.461538%,
  92.307692% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  92.307692%,
  96.153846% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  96.153846%,
  100% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }
}

@keyframes dmx-square9-d6 {
  0%,
  17.307692% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  17.307692%,
  25% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  25%,
  36.538462% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  36.538462%,
  42.307692% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  42.307692%,
  50% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  50%,
  53.846154% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  53.846154%,
  57.692308% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  57.692308%,
  61.538462% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  61.538462%,
  71.153846% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  71.153846%,
  76.923077% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  76.923077%,
  84.615385% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  84.615385%,
  88.461538% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  88.461538%,
  92.307692% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }

  92.307692%,
  96.153846% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  96.153846%,
  100% {
    opacity: var(--dmx-opacity-base);
    --dmx-bloom-level: 0;
  }
}

.dmx-square6-col-snake {
  animation: dmx-square6-col-snake calc(var(--dmx-cycle) * var(--dmx-speed, 1)) steps(5, end) infinite;
  animation-delay: calc(var(--dmx-col-pos, 0) * 0.2 * var(--dmx-cycle) * var(--dmx-speed, 1));
  will-change: opacity;
}

@keyframes dmx-square6-col-snake {
  0%,
  20% {
    opacity: calc(0.6 * var(--dmx-opacity-peak) + 0.25 * var(--dmx-opacity-mid) + 0.15 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  20%,
  40% {
    opacity: calc(0.3 * var(--dmx-opacity-peak) + 0.5 * var(--dmx-opacity-mid) + 0.2 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  40%,
  60% {
    opacity: calc(0.6 * var(--dmx-opacity-mid) + 0.4 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  60%,
  80% {
    opacity: calc(0.2 * var(--dmx-opacity-mid) + 0.8 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  80%,
  100% {
    opacity: calc(0.625 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }
}

.dmx-circular2-ring {
  animation: dmx-circular2-ring calc(var(--dmx-cycle) * var(--dmx-speed, 1)) steps(12, end) infinite;
  animation-delay: calc(var(--dmx-ring-order, 0) * 0.0833333333 * var(--dmx-cycle) * var(--dmx-speed, 1));
  will-change: opacity;
}

@keyframes dmx-circular2-ring {
  0%,
  8.333333% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  8.333333%,
  16.666667% {
    opacity: calc(0.6 * var(--dmx-opacity-peak) + 0.4 * var(--dmx-opacity-mid));
    --dmx-bloom-level: 0;
  }

  16.666667%,
  25% {
    opacity: calc(0.5 * var(--dmx-opacity-mid) + 0.5 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  25%,
  33.333333% {
    opacity: calc(0.3 * var(--dmx-opacity-mid) + 0.7 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  33.333333%,
  41.666667% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  41.666667%,
  50% {
    opacity: calc(0.6 * var(--dmx-opacity-peak) + 0.4 * var(--dmx-opacity-mid));
    --dmx-bloom-level: 0;
  }

  50%,
  58.333333% {
    opacity: calc(0.5 * var(--dmx-opacity-mid) + 0.5 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  58.333333%,
  66.666667% {
    opacity: calc(0.3 * var(--dmx-opacity-mid) + 0.7 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  66.666667%,
  75% {
    opacity: var(--dmx-opacity-peak);
    --dmx-bloom-level: 1;
  }

  75%,
  83.333333% {
    opacity: calc(0.6 * var(--dmx-opacity-peak) + 0.4 * var(--dmx-opacity-mid));
    --dmx-bloom-level: 0;
  }

  83.333333%,
  91.666667% {
    opacity: calc(0.5 * var(--dmx-opacity-mid) + 0.5 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }

  91.666667%,
  100% {
    opacity: calc(0.3 * var(--dmx-opacity-mid) + 0.7 * var(--dmx-opacity-base));
    --dmx-bloom-level: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dmx-dot,
  .dmx-ripple,
  .dmx-ripple-echo,
  .dmx-center-origin-ripple,
  .dmx-collapse,
  .dmx-hover-ripple,
  .dmx-path,
  .dmx-path-3,
  .dmx-diagonal-alt-sweep,
  .dmx-spiral-snake,
  .dmx-spiral-snake-3,
  .dmx-center-ripple-3,
  .dmx-snake-path-3,
  .dmx-frame-chase-3,
  .dmx-core-pulse-3,
  .dmx-distance-ripple-3,
  .dmx-ripple-echo-3,
  .dmx-diagonal-snake,
  .dmx-outer-snake,
  .dmx-middle-snake,
  .dmx-square9-bit,
  .dmx-square6-col-snake,
  .dmx-circular2-ring {
    animation: none !important;
    transition: none !important;
  }
}
`;var Bf=[{prefix:"dotm-square-",label:"Cuadrado"},{prefix:"dotm-circular-",label:"Circular"},{prefix:"dotm-triangle-",label:"Tri\xE1ngulo"},{prefix:"dotm-hex-",label:"Hex"},{prefix:"dotm-3x3-",label:"3\xD73"}],Hf=[{id:"solid-theme",label:"Acento",swatch:"var(--accent, #a78bfa)"},{id:"solid-mint",label:"Menta",swatch:"#34d399"},{id:"grad-sunset",label:"Atardecer",swatch:"linear-gradient(135deg, #ff5f6d, #ffc371, #ffe29a)"},{id:"grad-ocean",label:"Oc\xE9ano",swatch:"linear-gradient(140deg, #00c6ff, #0072ff, #4facfe)"},{id:"grad-neon",label:"Ne\xF3n",swatch:"linear-gradient(145deg, #b4ff39, #39ffb6, #00d4ff)"},{id:"grad-aurora",label:"Aurora",swatch:"linear-gradient(145deg, #ff3cac, #784ba0, #2b86c5)"},{id:"grad-fire",label:"Fuego",swatch:"linear-gradient(145deg, #ff512f, #dd2476, #ffb347)"},{id:"grad-prism",label:"Prisma",swatch:"linear-gradient(145deg, #12c2e9, #c471ed, #f64f59)"}],Rm=!1,wf=()=>{if(Rm)return;Rm=!0;let o=document.createElement("style");o.textContent=`:root { --color-dot-on: var(--accent, #a78bfa); }
${Sm}`,document.head.appendChild(o)},kf=(o,t,e={})=>{wf();let n=Ne.find(r=>r.id===t)??Ne[0];Xe(We(n.Component,{size:e.size??18,dotSize:e.dotSize??3,colorPreset:e.colorPreset??"solid-theme",animated:e.animated??!0,ariaLabel:e.ariaLabel??"Trabajando",opacityBase:.32,opacityMid:.65,opacityPeak:1}),o)};window.LensDotMatrix={loaders:Ne.map(({id:o,title:t})=>({id:o,title:t})),families:Bf,colors:Hf,mount:kf,unmount:o=>Xe(null,o)};})();
