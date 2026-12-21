import * as T from './vendor/three.module.min.js';
// Lightweight fallback for environments without a GPU: same scene graph and camera,
// with projected sprites, lines, and simplified lit meshes instead of GPU shaders.
export class ProjectedRenderer {
 constructor(){this.domElement=document.createElement('canvas');this.ctx=this.domElement.getContext('2d',{alpha:false});this.ratio=1;this.w=1;this.h=1;this.p=new T.Vector3();this.o=new T.Vector3();this.r=new T.Vector3();this.qq=new T.Quaternion();this.v=new T.Vector3();this.scale=new T.Vector3();this.spherical=new WeakMap();this.inverseOrbit=new T.Quaternion();this.viewOrbit=new T.Quaternion();this.rotM=new T.Matrix4();}
 setPixelRatio(r){this.ratio=Math.min(r,1.22)}
 setSize(w,h){this.w=w;this.h=h;this.domElement.width=Math.max(1,Math.round(w*this.ratio));this.domElement.height=Math.max(1,Math.round(h*this.ratio));this.ctx.setTransform(this.ratio,0,0,this.ratio,0,0)}
 setAnimationLoop(fn){const frame=t=>{requestAnimationFrame(frame);fn(t)};requestAnimationFrame(frame)}
 xy(x,y,z,obj,cam,out){this.p.set(x,y,z).applyMatrix4(obj.matrixWorld).project(cam);out[0]=(this.p.x*.5+.5)*this.w;out[1]=(.5-this.p.y*.5)*this.h;out[2]=this.p.z;return out}
 drawGlobe(obj,camera,img,radius){
    const sw=img.naturalWidth||img.width,sh=img.naturalHeight||img.height;
    if(!sw||!sh)return null;
    let holder=this.spherical.get(obj),n=radius>145?208:radius>60?152:radius>17?82:36;
    if(!holder||holder.img!==img){
      try{
        const sample=document.createElement('canvas');sample.width=Math.min(1200,sw);sample.height=Math.round(sample.width*sh/sw);
        const src=sample.getContext('2d',{willReadFrequently:true});src.drawImage(img,0,0,sample.width,sample.height);
        const target=document.createElement('canvas');
        holder={img,bits:src.getImageData(0,0,sample.width,sample.height),target,ctx:target.getContext('2d'),key:''};this.spherical.set(obj,holder);
      }catch{return null;}
    }
    obj.getWorldQuaternion(this.inverseOrbit).invert();camera.getWorldQuaternion(this.viewOrbit);
    this.inverseOrbit.multiply(this.viewOrbit);
    const key=[n,this.inverseOrbit.x,this.inverseOrbit.y,this.inverseOrbit.z,this.inverseOrbit.w].map((x,i)=>i?Math.round(x*105):x).join(',');
    if(holder.key===key)return holder.target;
    if(holder.target.width!==n){holder.target.width=n;holder.target.height=n;holder.out=holder.ctx.createImageData(n,n)}
    holder.key=key;const dst=holder.out.data,src=holder.bits.data,ow=holder.bits.width,oh=holder.bits.height;
    const e=this.rotM.makeRotationFromQuaternion(this.inverseOrbit).elements, half=n*.5, isSun=obj.userData.surfaceTexture==='sun';
    dst.fill(0);
    for(let j=0;j<n;j++){const vy=(half-j-.5)/half;for(let i=0;i<n;i++){
      const vx=(i+.5-half)/half,q=1-vx*vx-vy*vy;if(q<0)continue;
      const vz=Math.sqrt(q),x=e[0]*vx+e[4]*vy+e[8]*vz,y=e[1]*vx+e[5]*vy+e[9]*vz,z=e[2]*vx+e[6]*vy+e[10]*vz;
      const phi=(Math.atan2(z,-x)/(Math.PI*2)+1)%1,theta=Math.acos(Math.max(-1,Math.min(1,y)))/Math.PI;
      const si=((phi*ow|0)+(Math.min(oh-1,theta*oh|0))*ow)*4,di=(j*n+i)*4;
      const shade=isSun?.89+.10*vz:.47+.55*Math.max(0,-vx*.38+vy*.38+vz*.68);
      dst[di]=src[si]*shade;dst[di+1]=src[si+1]*shade;dst[di+2]=src[si+2]*shade;dst[di+3]=255;
    }}
    holder.ctx.putImageData(holder.out,0,0);return holder.target;
 }
 render(scene,cam){
  const ctx=this.ctx,W=this.w,H=this.h;scene.updateMatrixWorld();
  const back=ctx.createRadialGradient(W*.54,H*.42,5,W*.53,H*.48,Math.max(W*.65,H*.85));back.addColorStop(0,'#1e2855');back.addColorStop(.52,'#151b39');back.addColorStop(1,'#080e20');ctx.fillStyle=back;ctx.fillRect(0,0,W,H);
  const list=[];scene.traverseVisible(o=>{if(o.isMesh||o.isPoints||o.isLine||o.isSprite){const e=o.matrixWorld.elements;list.push([o.geometry?.attributes?.position?.count===1900?-91:e[14],o]);}});list.sort((a,b)=>a[0]-b[0]);
  const v=[0,0,0], end=[0,0,0], cen=[0,0,0];const color=(m,fallback='#a0c2ff')=>m.color?.getStyle()||fallback;
  for(const [,o] of list){let m=o.material;ctx.globalAlpha=m.opacity??1;
   this.xy(0,0,0,o,cam,cen);let [x,y,z]=cen; if(z>1.02||z<-.98)continue;
   if(o.isSprite){
     o.getWorldScale(this.scale);o.getWorldPosition(this.o);this.r.setFromMatrixColumn(cam.matrixWorld,0).multiplyScalar(this.scale.x*.50).add(this.o).project(cam);let rd=Math.abs((this.r.x*.5+.5)*W-x);if(rd<1||x+rd<0||x-rd>W||y+rd<0||y-rd>H)continue;rd=Math.min(rd*1.1,Math.max(W,H));
     let gradient=ctx.createRadialGradient(x,y,0,x,y,rd);const c=m.color?.getHexString()||'9ebdff';gradient.addColorStop(0,'#'+c+'a3');gradient.addColorStop(.44,'#'+c+'44');gradient.addColorStop(1,'#'+c+'00');ctx.globalCompositeOperation='lighter';ctx.fillStyle=gradient;ctx.fillRect(x-rd,y-rd,rd*2,rd*2);ctx.globalCompositeOperation='source-over';continue;
   }
   if(o.isPoints){
     let arr=o.geometry.attributes.position.array, rgb=o.geometry.attributes.color?.array;const sky=arr.length===1900*3;ctx.globalCompositeOperation='lighter';if(sky)ctx.globalAlpha=.74;
     let w=sky?1.05:Math.min(4.0,Math.max(.72,m.size*o.getWorldScale(this.scale).x*H*.20));const step=sky?3:(this.w<660&&arr.length>4500?6:3);
     for(let j=0;j<arr.length;j+=step){this.xy(arr[j],arr[j+1],arr[j+2],o,cam,v);if(v[0]<0||v[0]>W||v[1]<0||v[1]>H||v[2]>1||v[2]<-1)continue;ctx.fillStyle=rgb? (rgb[j]>rgb[j+2]?'#f9c69a':rgb[j]>rgb[j+1]?'#cf9de9':'#93beff'):color(m);
     ctx.globalAlpha=sky?(.32+(j%17)*.027):(.29+(j%19)*.025);ctx.fillRect(v[0],v[1],w,w)}
     ctx.globalCompositeOperation='source-over';continue;
   }
   if(o.isLine){
    const a=o.geometry.attributes.position.array,seg=o.isLineSegments;ctx.strokeStyle=color(m);ctx.lineWidth=seg?1.2:Math.min(2,Math.max(.65,o.getWorldScale(this.scale).x));ctx.beginPath();
    for(let j=0;j<a.length;j+=3){this.xy(a[j],a[j+1],a[j+2],o,cam,v);if(!j||(seg&&j%6===0)||v[2]>1||v[2]<-1)ctx.moveTo(v[0],v[1]);else ctx.lineTo(v[0],v[1]);}
    if(o.isLineLoop)ctx.closePath();ctx.stroke();continue;
   }
   if(o.isMesh){
    const type=o.geometry.type;

    if(o.userData.facetProjection){
      const attr=o.geometry.attributes.position,index=o.geometry.index,col=o.geometry.attributes.color, xyz=new Float32Array(attr.count*3),out=[], paint=new T.Color();
      for(let j=0;j<attr.count;j++){this.xy(attr.getX(j),attr.getY(j),attr.getZ(j),o,cam,v);xyz.set(v,j*3);}
      const N=index?.count??attr.count;
      for(let j=0;j<N;j+=3){let ia=index?index.array[j]:j,ib=index?index.array[j+1]:j+1,ic=index?index.array[j+2]:j+2;
        let a=ia*3,b=ib*3,c=ic*3,ux=xyz[b]-xyz[a],uy=xyz[b+1]-xyz[a+1],vx=xyz[c]-xyz[a],vy=xyz[c+1]-xyz[a+1],area=ux*vy-uy*vx;
        if(Math.abs(area)<.075||(area>=0&&m.side!==T.DoubleSide)||xyz[a+2]>=1||xyz[b+2]>=1||xyz[c+2]>=1)continue;
        out.push({a,b,c,ia,ib,ic,d:(xyz[a+2]+xyz[b+2]+xyz[c+2])/3,light:.81+.14*(-uy-vy)/(Math.hypot(ux+vx,uy+vy)||1)});
      }
      out.sort((a,b)=>b.d-a.d);ctx.lineWidth=.60;
      for(const {a,b,c,ia,ib,ic,light} of out){
        if(col)paint.setRGB((col.getX(ia)+col.getX(ib)+col.getX(ic))/3,(col.getY(ia)+col.getY(ib)+col.getY(ic))/3,(col.getZ(ia)+col.getZ(ib)+col.getZ(ic))/3);
        else paint.copy(m.color);
        ctx.fillStyle=ctx.strokeStyle=paint.multiplyScalar(light).getStyle();
        ctx.beginPath();ctx.moveTo(xyz[a],xyz[a+1]);ctx.lineTo(xyz[b],xyz[b+1]);ctx.lineTo(xyz[c],xyz[c+1]);ctx.closePath();ctx.fill();ctx.stroke();
      }
      continue;
    }

    if(['CapsuleGeometry','CylinderGeometry','TorusGeometry','TubeGeometry','ConeGeometry'].includes(type)){
      const attr=o.geometry.attributes.position,index=o.geometry.index;
      const arr=attr.array,tps=new Float32Array(attr.count*3),colors=['.56','.68','.80','.91','1'];
      for(let j=0;j<attr.count;j++){let l=j*3;this.xy(arr[l],arr[l+1],arr[l+2],o,cam,v);tps.set(v,l);}
      const N=index?.count??attr.count, groups=Array.from({length:5},()=>[]);
      for(let j=0;j<N;j+=3){
       const a=3*(index?index.array[j]:j),b=3*(index?index.array[j+1]:j+1),c=3*(index?index.array[j+2]:j+2);
       const A=tps[a],Ay=tps[a+1],B=tps[b],By=tps[b+1],C=tps[c],Cy=tps[c+1];
       const cross=(B-A)*(Cy-Ay)-(C-A)*(By-Ay);if(cross>=-.13||tps[a+2]>=1||tps[b+2]>=1||tps[c+2]>=1)continue;
       const weight=.54+.24*Math.sin(Math.atan2(By-Ay,B-A)+1)+.15*Math.cos((tps[a+2]+tps[c+2])*10);
       groups[Math.max(0,Math.min(4,Math.floor(weight*5)))].push(a,b,c);
      }
      const co=m.color;
      for(let j=0;j<5;j++){
       const bucket=groups[j];if(!bucket.length)continue;ctx.globalAlpha=1;ctx.fillStyle=co?co.clone().multiplyScalar(+colors[j]).getStyle():color(m);
       ctx.beginPath();for(let k=0;k<bucket.length;k+=3){const a=bucket[k],b=bucket[k+1],c=bucket[k+2];ctx.moveTo(tps[a],tps[a+1]);ctx.lineTo(tps[b],tps[b+1]);ctx.lineTo(tps[c],tps[c+1]);ctx.closePath();}ctx.fill();
      }
      continue;
    }

    if(type==='BoxGeometry'){
      const pts=[];for(let j=0;j<8;j++)pts.push(this.xy((j&1)-.5,((j>>1)&1)-.5,(j>>2)-.5,o,cam,[]));
      const faces=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]];
      faces.sort((a,b)=>b.reduce((t,k)=>t+pts[k][2],0)-a.reduce((t,k)=>t+pts[k][2],0));
      for(let j=0;j<faces.length;j++){const f=faces[j];ctx.fillStyle=color(m);ctx.globalAlpha=.73+j*.052;ctx.beginPath();f.forEach((k,u)=>{if(!u)ctx.moveTo(pts[k][0],pts[k][1]);else ctx.lineTo(pts[k][0],pts[k][1]);});ctx.closePath();ctx.fill();}
      continue;
    }
    o.getWorldScale(this.scale);o.getWorldPosition(this.o);this.r.setFromMatrixColumn(cam.matrixWorld,0).multiplyScalar(this.scale.x*.5).add(this.o).project(cam);let rd=Math.abs((this.r.x*.5+.5)*W-x);if(rd<.60||x+rd<0||x-rd>W||y+rd<0||y-rd>H)continue;rd=Math.min(rd,Math.max(W,H));
    if(o.userData.surfaceTexture&&m.map?.image){const shaded=this.drawGlobe(o,cam,m.map.image,rd);if(shaded){ctx.drawImage(shaded,x-rd,y-rd,rd*2,rd*2);continue;}}
    if(o.userData.ellipsoidProjection){
      const a=[0,0,0],b=[0,0,0],c=[0,0,0];this.xy(.5,0,0,o,cam,a);this.xy(0,.5,0,o,cam,b);this.xy(0,0,.5,o,cam,c);
      const xx=a[0]-x,xy=a[1]-y,yx=b[0]-x,yy=b[1]-y,zx=c[0]-x,zy=c[1]-y, A=xx*xx+yx*yx+zx*zx,B=xy*xy+yy*yy+zy*zy,C=xx*xy+yx*yy+zx*zy;
      const d=Math.hypot(A-B,2*C), major=Math.sqrt((A+B+d)/2), minor=Math.sqrt(Math.max(.01,(A+B-d)/2));
      ctx.beginPath();ctx.ellipse(x,y,major,minor,.5*Math.atan2(2*C,A-B),0,2*Math.PI);ctx.fillStyle=color(m);ctx.fill();continue;
    }
    const tall=type==='CylinderGeometry'?1.21:type==='CapsuleGeometry'?1.39:1;
    ctx.save();ctx.translate(x,y);if(type==='CylinderGeometry')ctx.rotate(.19);if(type==='CapsuleGeometry')ctx.rotate(-1);
    ctx.beginPath();ctx.ellipse(0,0,type==='CapsuleGeometry'?rd*.40:rd,rd*tall,0,0,2*Math.PI);ctx.clip();ctx.fillStyle=color(m);ctx.fillRect(-rd,-rd*tall,rd*2,rd*2*tall);
    if(m.map?.image){const src=m.map.image;const phase=((o.parent.rotation.y*.159)%1+1)%1;const span=rd*2.75;ctx.drawImage(src,-rd-phase*span,-rd,span,rd*2);ctx.drawImage(src,-rd+(1-phase)*span,-rd,span,rd*2);}
    let shade=ctx.createRadialGradient(-rd*.38,-rd*.37,rd*.03,rd*.27,rd*.22,rd*1.31);shade.addColorStop(0,'#ffffff41');shade.addColorStop(.44,'#0000');shade.addColorStop(1,'#050918bc');ctx.fillStyle=shade;ctx.fillRect(-rd,-rd*tall,rd*2,rd*2*tall);ctx.restore();
   }
  }
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 }
}