(() => {
  const effects=[];
  // Warm window clusters in the original 1672 × 941 scene.
  const windows=[[443,749],[223,750],[337,756],[675,757],[649,758],[354,759],[453,763],[394,764],[625,765],[606,767],[309,771],[419,771],[437,771],[378,778],[462,778],[480,778],[322,782],[227,783],[256,784],[288,784],[563,784],[504,786],[272,791],[522,791],[417,795],[575,798],[372,800],[623,802],[398,803],[656,807]];
  window.startEffect=(kind,x,y)=>{
    if(effects.length===5)effects.shift();
    effects.push({kind,u:x/w,v:y/h,start:performance.now(),phase:rand()*tau});
  };

  function meteor(x,y,t,unit){
    const dx=(x<w*.5?1:-1)*Math.min(w*.72,h*.8), dy=Math.abs(dx)*.39;
    const a=clamp(t*7)*clamp((1.22-t)*3);
    const head=t-.14, tail=Math.min(.47,t);
    x+=dx*head;y+=dy*head;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(Math.atan2(dy,dx));
    const length=tail*Math.hypot(dx,dy);
    if(length>0){
      const strip=ctx.createLinearGradient(-length,0,0,0);
      strip.addColorStop(0,'#72afff00');
      strip.addColorStop(.68,'#afdcffa0');
      strip.addColorStop(1,'#fff1ba');
      ctx.globalAlpha=a;ctx.fillStyle=strip;ctx.shadowColor='#aacdff';ctx.shadowBlur=9*unit;
      ctx.beginPath();ctx.moveTo(-length,0);ctx.lineTo(0,-1.7*unit);ctx.lineTo(0,1.7*unit);ctx.fill();
    }
    ctx.restore();
    glow(white,x,y,48*unit,a*.88);glow(gold,x,y,19*unit,a);
    flash(x,y,14*unit,a);
    for(let i=1;i<37;i++){
      const lag=tail*i/37;
      glow(white,x-dx*lag,y-dy*lag+Math.sin(i*17+t*3)*lag*20*unit,(3+i%5)*unit,a*(1-i/37)*.67);
    }
  }

  function town(x,t,phase,unit){
    for(const [u,v] of windows){
      const wx=left+sw*u/1672,wy=topY+sh*v/941;
      const delay=reduced.matches?0:Math.abs(wx-x)/sw*2;
      const a=clamp((t-delay)*5)*clamp((4.4-t)*.72);
      if(a>0)glow(gold,wx,wy,unit*(17+u%12),a*.87);
    }
    if(reduced.matches)return;
    const y=topY+sh*.818, k=clamp(t/.72);
    if(k<1){
      for(let i=0;i<13;i++){
        const p=k-i*.024;
        if(p>=0)glow(gold,x,y-sh*.155*p*(2-p),unit*8,1-i/13);
      }
    }else if(t<2.55){
      const age=t-.72,fade=clamp((1.83-age)*.92);
      const cy=y-sh*.155+sh*.038*age*age;
      glow(gold,x,cy,sh*.13,clamp(1-age*2)*.65);
      for(let i=0;i<52;i++){
        const angle=i*2.4+phase;
        const r=sh*(.044+.046*(i%7)/6)*(1-Math.exp(-age*3.2));
        const fx=x+Math.cos(angle)*r, fy=cy+Math.sin(angle)*r;
        glow(gold,fx,fy,unit*(6+i%6),fade);
        flash(fx,fy,unit*(2+i%4),fade*(.7+.3*Math.sin(i+age*12)));
      }
    }
  }

  function powder(x,y,t,phase,unit){
    const fade=clamp(1.4-t);
    for(let i=0;i<40;i++){
      const vx=Math.sin(i*3.6+phase),vy=.55+.45*Math.cos(i*17+phase);
      const fx=x+unit*vx*t*105, fy=y+unit*t*(98*t-211*vy);
      if(fy>y)continue;
      if(i%4===0)glow(white,fx,fy,(25+52*t)*unit,fade*.18);
      else{
        glow(white,fx,fy,(5+i%8)*unit,fade*.75);
        if(i%3===0)flash(fx,fy,unit*5,fade*.73);
      }
    }
  }
  window.drawEffects=now=>{
    const unit=Math.max(.65,Math.min(1.55,sh/900));
    for(let i=effects.length-1;i>=0;i--){
      const {kind,u,v,start,phase}=effects[i],t=Math.max(0,(now-start)/1000);
      const x=u*w,y=v*h;
      if(t>(kind==='town'?4.4:1.4)){effects.splice(i,1);continue}
      if(kind==='town')town(x,t,phase,unit);
      else if(reduced.matches){
        glow(kind==='sky'?gold:white,x,y,56*unit,.45*clamp(1.4-t));
        flash(x,y,16*unit,clamp(1.4-t));
      }else if(kind==='sky')meteor(x,y,t,unit);
      else powder(x,y,t,phase,unit);
    }
  };
})();
