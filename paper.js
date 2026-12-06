// On demand: the GPU only draws while a leaf is moving.
window.foldPaper = (() => {
  let renderer, frame, clean;
  function paint(source, rect, cover) {
    const canvas = document.createElement('canvas');
    const scale = Math.min(2, 1600 / Math.max(rect.width, rect.height));
    canvas.width = Math.round(rect.width * scale);
    canvas.height = Math.round(rect.height * scale);
    const c = canvas.getContext('2d');
    c.scale(scale, scale);
    c.fillStyle = cover ? '#214937' : '#f6efdf';
    c.fillRect(0, 0, rect.width, rect.height);
    if (cover) {
      c.strokeStyle = '#b49d69';
      [12,16].forEach(k => c.strokeRect(k,k,rect.width-2*k,rect.height-2*k));
    }
    for (const img of source.querySelectorAll('img')) {
      if (!img.naturalWidth) continue;
      const r = img.getBoundingClientRect();
      const fit = Math.min(r.width/img.naturalWidth,r.height/img.naturalHeight);
      const w = img.naturalWidth*fit, h = img.naturalHeight*fit;
      const x = r.left-rect.left+(r.width-w)/2, y = r.top-rect.top+(r.height-h)/2;
      c.fillStyle='#fffcf1'; c.fillRect(x-4,y-4,w+8,h+12);
      c.drawImage(img,x,y,w,h);
    }
    if (cover) for (const el of source.querySelectorAll('p,h1,button')) {
      const r=el.getBoundingClientRect(), s=getComputedStyle(el);
      c.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily;
      c.textAlign='center'; c.textBaseline='middle'; c.fillStyle='#e8d7a9';
      c.fillText(el.textContent,rect.width/2,r.top-rect.top+r.height/2);
    }
    return canvas;
  }
  return function fold(source, direction, cover=false) {
    if (!window.THREE || matchMedia('(prefers-reduced-motion:reduce)').matches || !source || source.classList.contains('endpaper')) return;
    if (clean) clean();
    const rect = source.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    try {
      renderer ||= new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
      if(renderer.getContext().isContextLost()) return;
      const {width:w,height:h}=rect;
      const bitmap=paint(source,rect,cover);
      const tex=new THREE.CanvasTexture(bitmap); tex.colorSpace=THREE.SRGBColorSpace;
      const geo=new THREE.PlaneGeometry(w,h,56,8);
      const mat=new THREE.MeshStandardMaterial({map:tex,side:THREE.DoubleSide,roughness:.92});
      const scene=new THREE.Scene();
      scene.add(new THREE.Mesh(geo,mat),new THREE.AmbientLight(0xffffff,1.9));
      const key=new THREE.DirectionalLight(0xfff4dc,2);key.position.set(-2,3,5);scene.add(key);
      const camera=new THREE.OrthographicCamera(-w*.56,w*.56,h*.56,-h*.56,.1,5000);
      camera.position.z=2000;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));
      renderer.setSize(w*1.12,h*1.12,false);
      const canvas=renderer.domElement;
      canvas.setAttribute('aria-hidden','true');
      Object.assign(canvas.style,{position:'fixed',top:(rect.top-h*.06)+'px',left:(rect.left-w*.06)+'px',width:w*1.12+'px',height:h*1.12+'px',pointerEvents:'none',zIndex:9});
      document.body.append(canvas);
      const pos=geo.attributes.position, base=pos.array.slice();
      const start=performance.now(), duration=cover?1190:1120;
      clean=()=>{cancelAnimationFrame(frame);canvas.remove();tex.dispose();mat.dispose();geo.dispose();clean=null;};
      function draw(now){
        const t=Math.min(1,(now-start)/duration), e=t*t*(3-2*t);
        for(let j=0;j<pos.count;j++){
          const x=base[j*3], y=base[j*3+1], u=.5+direction*x/w;
          const bend=(cover?.09:1.35)*Math.sin(Math.PI*e);
          const angle=e*(cover?1.68:1.96);
          const dx=bend<.001?u*Math.cos(angle):(Math.sin(angle+bend*u)-Math.sin(angle))/bend;
          const dz=bend<.001?u*Math.sin(angle):(Math.cos(angle)-Math.cos(angle+bend*u))/bend;
          pos.setXYZ(j,direction*w*(dx-.5),y+w*.012*u*Math.sin(Math.PI*e),w*dz);
        }
        pos.needsUpdate=true;geo.computeVertexNormals();
        canvas.style.opacity=String(Math.min(1,(1-t)*4));
        renderer.render(scene,camera);
        if(t<1)frame=requestAnimationFrame(draw);else clean();
      }
      draw(start);return true;
    } catch {if(clean) clean();return false;}
  };
})();
