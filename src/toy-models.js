import * as THREE from 'three';
import { GADGETS } from './gadgets.js';

export const PROFILE_WIDTH = 2.75;
export const PROFILE_HEIGHT = 2.45;

export function makeToyModel(type, tools) {
  const part = GADGETS[type];
  if (!part) return null;
  const { box, mesh, polygon, cylinderAcross, partFinish, materials } = tools;
  const toy = new THREE.Group();
  const paint = partFinish(part.color);
  const { black, rubber, silver, steel, white, gold, gunmetal } = materials;
  const plate = (w,h,d,mat,x=0,y=0,z=0) => box(toy,w,h,d,mat,x,y,z,0.015);
  const foil = (points,mat,z=0,depth=.14) => polygon(toy,points,depth,mat,z,0.014);
  const orb = (x,y,z,r,mat,sx=1,sy=1,sz=1) => {
    const object = mesh(toy,new THREE.SphereGeometry(r,24,16),mat,x,y,z);
    object.scale.set(sx,sy,sz);
    return object;
  };
  const cylinder = (r,w,mat,x=0,y=0,z=0,axis='z') => cylinderAcross(toy,r,w,mat,x,y,z,axis);
  const ring = (r,t,mat,x=0,y=0,z=0) => mesh(toy,new THREE.TorusGeometry(r,t,8,36),mat,x,y,z);
  const rod = (x1,y1,x2,y2,w,mat,z=0) => {
    const piece=plate(Math.hypot(x2-x1,y2-y1),w,w,mat,(x1+x2)/2,(y1+y2)/2,z);
    piece.rotation.z=Math.atan2(y2-y1,x2-x1);
  };
  const curve = (points,r,mat) => mesh(toy,new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),24,r,10),mat);

  switch(type) {
    case 'marble':
      orb(0,0,0,part.radius,paint);
      break;
    case 'rubberball': {
      orb(0,0,0,part.radius,paint);
      const stripe=ring(part.radius-.006,.014,white);
      stripe.rotation.y=.7;
      const band=ring(part.radius-.005,.012,black);
      band.rotation.x=1.0;
      break;
    }
    case 'dynamite':
      plate(.96,.22,.63,black,0,-.23);
      for (const z of [-.18,.16]) {
        cylinder(.16,.9,paint,0,-.05,z,'x');
        cylinder(.164,.17,gunmetal,-.22,-.05,z,'x');
        cylinder(.164,.17,gunmetal,.22,-.05,z,'x');
        cylinder(.065,.035,gold,.46,-.05,z,'x');
      }
      orb(0,.13,.15,.087,gold,1.25,.67,1);
      break;
    case 'pipe':
      curve([[-.94,.29,0],[-.58,.29,0],[-.32,.14,0],[-.22,-.20,0],[.07,-.32,0],[.94,-.32,0]],.17,paint);
      for (const [x,y] of [[-.93,.29],[.94,-.32]]) {
        ring(.172,.038,silver,x,y).rotation.y=Math.PI/2;
        cylinder(.146,.022,black,x+Math.sign(x)*.01,y,0,'x');
      }
      for (const x of [.21,.46]) cylinder(.177,.055,steel,x,-.32,0,'x');
      break;
    case 'blaster':
      plate(.93,.15,.62,black,-.09,-.28);
      foil([[-.65,-.20],[-.57,.03],[-.20,.19],[.37,.14],[.43,-.12],[.15,-.26]],paint,0,.43);
      cylinder(.155,.32,gold,.46,.04,0,'x');
      ring(.121,.031,white,.63,.04,0).rotation.y=Math.PI/2;
      plate(.21,.13,.26,white,-.42,.15);
      for (const x of [-.35,-.20,-.05]) plate(.055,.05,.025,white,x,-.04,.238);
      break;
    case 'cat':
      plate(1.04,.12,.60,gunmetal,0,-.29);
      orb(-.16,-.061,0,.22,paint,1.30,1,.88);
      orb(.02,.22,0,.171,paint);
      for (const [x,z] of [[-.08,.087],[.12,.073]]) {
        foil([[x-.068,.32],[x+.058,.32],[x+.016,.50]],paint,z,.11);
        foil([[x-.035,.37],[x+.034,.37],[x+.015,.45]],white,z+.058,.017);
      }
      for (const x of [-.045,.088]) orb(x,.25,.153,.019,black);
      orb(.018,.195,.170,.021,gold);
      orb(.32,.035,.24,.104,paint,1.73,.63,.68);
      curve([[-.26,-.13,-.08],[-.48,-.13,-.08],[-.52,.05,-.06],[-.4,.19,-.03]],.054,paint);
      break;
    case 'swing':
      for (const z of [-.26,.26]) {
        rod(-.65,-.48,-.50,.76,.07,paint,z);
        rod(.65,-.48,.50,.76,.07,paint,z);
        rod(-.50,.76,.50,.76,.077,paint,z);
        rod(-.24,.75,-.24,.02,.025,silver,z);
        rod(.24,.75,.24,.02,.025,silver,z);
      }
      plate(.63,.085,.57,paint,0,0);
      plate(1.36,.12,.56,black,0,-.53);
      break;
    case 'catapult':
      plate(1.53,.14,.68,gunmetal,0,-.32);
      foil([[-.23,-.25],[.20,-.25],[.02,.01]],paint,0,.56);
      cylinder(.10,.69,steel,.03,-.06);
      rod(-.61,-.19,.53,.10,.093,paint);
      orb(.51,.12,0,.149,black,1.20,.42,1.17);
      cylinder(.063,.19,silver,-.50,-.14,.25);
      break;
    case 'switch':
      plate(.8,.27,.65,gunmetal,0,-.16);
      plate(.66,.07,.51,paint,0,.02);
      rod(-.18,.05,.14,.25,.081,silver,.08);
      orb(.16,.26,.08,.094,paint);
      ring(.09,.023,black,-.23,-.12,.34);
      break;
    case 'lens':
      plate(.83,.085,.61,gunmetal,0,-.52);
      rod(0,-.49,0,-.25,.10,paint,0);
      ring(.30,.063,paint,0,.04,0);
      ring(.254,.018,silver,0,.04,.063);
      mesh(toy,new THREE.CircleGeometry(.246,36),partFinish('#99d6ee'),0,.04,.023).scale.set(1,.78,1);
      rod(.42,.12,.13,-.17,.035,white,.058);
      break;
    case 'flashlight':
      cylinder(.117,.69,paint,-.17,-.055,0,'x');
      cylinder(.167,.28,gunmetal,.32,-.055,0,'x');
      cylinder(.136,.26,paint,.366,-.055,0,'x');
      cylinder(.107,.02,white,.507,-.055,0,'x');
      for (const x of [-.46,-.32,-.20]) cylinder(.121,.045,black,x,-.055,0,'x');
      plate(.18,.05,.13,gold,-.11,.075);
      break;
    case 'rocket': {
      const hull=[[-.59,-.11],[.28,-.11],[.65,.015],[.28,.155],[-.59,.155]];
      foil(hull,white,0,.38);
      foil([[.29,-.105],[.65,.015],[.29,.153]],paint,0,.40);
      for(const z of [-.16,.16]) foil([[-.56,-.082],[-.15,-.06],[-.56,-.33],[-.69,-.33]],paint,z,.065);
      cylinder(.13,.16,gunmetal,-.58,.025,0,'x');
      cylinder(.077,.026,paint,-.668,.025,0,'x');
      cylinder(.073,.022,black,.04,.028,.203);
      cylinder(.034,.025,paint,.04,.028,.22);
      break;
    }
    case 'car':
      foil([[-.69,-.21],[-.58,-.02],[-.30,.03],[-.19,.18],[.24,.18],[.40,.015],[.64,-.04],[.69,-.21]],paint,0,.52);
      foil([[-.29,.052],[-.15,.177],[.225,.177],[.37,.052]],partFinish('#8cc8e5'),.206,.068);
      for(const x of [-.43,.43]) for(const z of [-.26,.26]) {
        cylinder(.158,.12,rubber,x,-.215,z);
        cylinder(.079,.135,silver,x,-.215,z);
      }
      plate(.11,.069,.28,white,.60,-.071);
      break;
    case 'bike':
      for (const x of [-.49,.49]) {
        ring(.214,.035,rubber,x,-.206,.025);
        ring(.177,.014,silver,x,-.206,.026);
        for (const [dx,dy] of [[.14,.094],[.02,.17],[-.14,.094]]) rod(x-dx,-.206-dy,x+dx,-.206+dy,.015,steel,.028);
      }
      rod(-.49,-.205,-.14,.23,.046,paint,.04);
      rod(-.49,-.205,.13,-.09,.067,paint,.04);
      rod(.13,-.09,-.14,.23,.052,paint,.04);
      rod(-.14,.23,.33,.22,.045,paint,.04);
      rod(.13,-.09,.33,.22,.050,paint,.04);
      rod(.33,.22,.49,-.205,.046,silver,.04);
      plate(.23,.058,.12,black,-.16,.25,.03);
      plate(.13,.045,.30,silver,.36,.25,.03);
      break;
    case 'robot':
      plate(.49,.42,.35,paint,0,-.066);
      plate(.48,.29,.39,steel,0,.33);
      plate(.4,.12,.031,black,0,.35,.209);
      for (const x of [-.105,.105]) plate(.078,.050,.022,paint,x,.35,.23);
      for (const x of [-.17,.17]) {
        plate(.12,.24,.16,silver,x,-.33);
        plate(.19,.073,.26,gunmetal,x,-.47,.05);
      }
      rod(-.44,-.12,-.27,.072,.084,silver,.071);
      rod(.27,.08,.49,-.023,.081,silver,.071);
      orb(.48,-.010,.092,.086,paint);
      rod(.026,.46,.105,.61,.035,steel);
      orb(.11,.62,0,.043,gold);
      break;
    case 'rotor':
      plate(.86,.26,.58,gunmetal,-.07,-.22);
      cylinder(.263,.11,paint,.19,.03,0,'x');
      cylinder(.218,.126,black,.207,.03,0,'x');
      for (let i=0; i<5; i+=1) {
        const blade=plate(.04,.29,.069,paint,.285,.03,0);
        blade.rotation.x=i*Math.PI*2/5;
      }
      cylinder(.07,.15,silver,.25,.03,0,'x');
      break;
  }
  return toy;
}
