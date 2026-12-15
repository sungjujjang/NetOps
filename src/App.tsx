import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  addEdge,
  useEdgesState,
  useNodesState,
  Handle,
  Position,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
  type ReactFlowInstance,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Box,
  Cable,
  CheckCircle2,
  ChevronLeft,
  Circle,
  Cpu,
  Laptop,
  Monitor,
  Network,
  Play,
  RotateCcw,
  Router as RouterIcon,
  Server,
  Shield,
  XCircle,
} from 'lucide-react';

type DeviceType = 'pc' | 'laptop' | 'switch' | 'hub' | 'router' | 'firewall' | 'server';
type Device = { id: string; name: string; type: DeviceType; ip: string; mask: string; gateway: string; dns: string; price: number; status: 'online' | 'offline' };
type Mission = {
  id: number;
  title: string;
  category: string;
  level: '쉬움' | '보통' | '어려움';
  budget: number;
  available: DeviceType[];
  description: string;
  goals: string[];
  setup: () => { devices: Device[]; nodes: Node[]; edges: Edge[] };
  check: (ctx: Ctx) => string | null;
};
type Ctx = { devices: Device[]; edges: Edge[]; budget: number; total: number };

const catalog: { type: DeviceType; label: string; price: number; icon: typeof Cpu; tint: string; hint: string }[] = [
  { type: 'pc', label: 'PC', price: 100, icon: Monitor, tint: 'cyan', hint: '유선 단말' },
  { type: 'laptop', label: '노트북', price: 120, icon: Laptop, tint: 'teal', hint: '이동형 단말' },
  { type: 'switch', label: '스위치', price: 200, icon: Network, tint: 'violet', hint: '같은 네트워크 분배' },
  { type: 'hub', label: '허브', price: 80, icon: Box, tint: 'gray', hint: '저렴한 공유 연결' },
  { type: 'router', label: '라우터', price: 350, icon: RouterIcon, tint: 'amber', hint: '네트워크 간 연결' },
  { type: 'firewall', label: '방화벽', price: 400, icon: Shield, tint: 'red', hint: '내부/외부 경계 보호' },
  { type: 'server', label: '서버', price: 500, icon: Server, tint: 'green', hint: '서비스/DNS 제공' },
];

function clone<T>(v: T): T { return JSON.parse(JSON.stringify(v)) as T; }
function now() { return new Date().toLocaleTimeString('ko-KR', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }); }
function readCompleted(): number[] {
  try { const raw = JSON.parse(localStorage.getItem('netops-completed') || '[]'); return Array.isArray(raw) ? raw.filter((x): x is number => typeof x === 'number') : []; } catch { return []; }
}

function priceOf(type: DeviceType) {
  return type === 'pc' ? 100 : type === 'laptop' ? 120 : type === 'switch' ? 200 : type === 'hub' ? 80 : type === 'router' ? 350 : type === 'firewall' ? 400 : 500;
}
function labelOf(type: DeviceType) {
  return catalog.find((c) => c.type === type)?.label ?? type;
}
function prefixOf(type: DeviceType) {
  return type === 'pc' ? 'PC' : type === 'laptop' ? 'LAP' : type === 'switch' ? 'SW' : type === 'hub' ? 'HUB' : type === 'router' ? 'RTR' : type === 'firewall' ? 'FW' : 'SRV';
}
function isEnd(type: DeviceType) { return type === 'pc' || type === 'laptop' || type === 'server'; }
function isInfra(type: DeviceType) { return !isEnd(type); }

function d(id: string, name: string, type: DeviceType, ip = '', mask = '', gateway = '', dns = '', price?: number): Device {
  return { id, name, type, ip, mask, gateway, dns, price: price ?? priceOf(type), status: 'online' };
}
function n(device: Device, x: number, y: number): Node { return { id: device.id, type: 'device', position: { x, y }, data: { device } }; }
function e(id: string, source: string, target: string): Edge { return { id, source, target }; }

function hasLink(edges: Edge[], a: string, b: string) { return edges.some((ed) => (ed.source === a && ed.target === b) || (ed.source === b && ed.target === a)); }
function byId(devices: Device[], id: string) { return devices.find((x) => x.id === id); }
function netOf(ip: string) { const p = ip.trim().split('.'); return p.length === 4 ? p.slice(0, 3).join('.') : ''; }
function sameNet(a: string,b: string){ return !!netOf(a) && netOf(a)===netOf(b); }
function validIp(ip: string) { const p = ip.trim().split('.'); if (p.length !== 4) return false; return p.every((x) => /^\d+$/.test(x) && Number(x) >= 0 && Number(x) <= 255); }
function graph(devices: Device[], edges: Edge[]) {
  const adj = new Map<string, string[]>();
  for (const dev of devices) adj.set(dev.id, []);
  for (const ed of edges) {
    if (!adj.has(ed.source) || !adj.has(ed.target)) continue;
    adj.get(ed.source)!.push(ed.target);
    adj.get(ed.target)!.push(ed.source);
  }
  return adj;
}
function reachable(devices: Device[], edges: Edge[], from: string, to: string) {
  return !!pathBetween(devices, edges, from, to);
}
function pathBetween(devices: Device[], edges: Edge[], from: string, to: string): string[] | null {
  const adj = graph(devices, edges);
  if (!adj.has(from) || !adj.has(to)) return null;
  const q = [from];
  const seen = new Set([from]);
  const prev = new Map<string, string>();
  while (q.length) {
    const cur = q.shift()!;
    if (cur === to) {
      const path = [cur];
      while (prev.has(path[0])) path.unshift(prev.get(path[0])!);
      return path;
    }
    for (const nx of adj.get(cur) ?? []) {
      if (seen.has(nx)) continue;
      seen.add(nx);
      prev.set(nx, cur);
      q.push(nx);
    }
  }
  return null;
}
function pathIncludesType(devices: Device[], edges: Edge[], from: string, to: string, type: DeviceType) {
  const path = pathBetween(devices, edges, from, to);
  if (!path) return false;
  return path.some((id) => devices.find((d) => d.id === id)?.type === type);
}
function linked(devices: Device[], edges: Edge[], type: DeviceType) {
  return devices.filter((x) => x.type === type && edges.some((ed) => ed.source === x.id || ed.target === x.id));
}
function edgeCountOf(edges: Edge[], id: string) { return edges.filter((ed) => ed.source === id || ed.target === id).length; }

function checkBasic(ctx: Ctx, req: { minPc?: number; minLaptop?: number; minEnd?: number; minServer?: number; minSwitch?: number; minHub?: number; minRouter?: number; minFirewall?: number; maxRouter?: number; minEdges?: number; allEndLinked?: boolean; allPcLinked?: boolean; allServerLinked?: boolean; noRouter?: boolean; noHub?: boolean; }) {
  const { devices, edges, budget, total } = ctx;
  const pcs = devices.filter((x) => x.type === 'pc');
  const laptops = devices.filter((x) => x.type === 'laptop');
  const ends = devices.filter((x) => isEnd(x.type));
  const servers = devices.filter((x) => x.type === 'server');
  const switches = devices.filter((x) => x.type === 'switch');
  const hubs = devices.filter((x) => x.type === 'hub');
  const routers = devices.filter((x) => x.type === 'router');
  const firewalls = devices.filter((x) => x.type === 'firewall');
  if (budget > total) return '예산을 초과했습니다.';
  if (req.minPc && pcs.length < req.minPc) return `PC가 ${req.minPc}대 이상 필요합니다.`;
  if (req.minLaptop && laptops.length < req.minLaptop) return `노트북이 ${req.minLaptop}대 이상 필요합니다.`;
  if (req.minEnd && ends.length < req.minEnd) return `단말 장비가 ${req.minEnd}대 이상 필요합니다.`;
  if (req.minServer && servers.length < req.minServer) return `서버가 ${req.minServer}대 이상 필요합니다.`;
  if (req.minSwitch && switches.length < req.minSwitch) return `스위치가 ${req.minSwitch}개 이상 필요합니다.`;
  if (req.minHub && hubs.length < req.minHub) return `허브가 ${req.minHub}개 이상 필요합니다.`;
  if (req.minRouter && routers.length < req.minRouter) return `라우터가 ${req.minRouter}개 이상 필요합니다.`;
  if (req.minFirewall && firewalls.length < req.minFirewall) return `방화벽이 ${req.minFirewall}개 이상 필요합니다.`;
  if (req.maxRouter !== undefined && routers.length > req.maxRouter) return '라우터 개수가 조건에 맞지 않습니다.';
  if (req.noRouter && routers.length > 0) return '이 미션에서는 라우터를 사용하지 마세요.';
  if (req.noHub && hubs.length > 0) return '이 미션에서는 허브를 사용하지 마세요.';
  if (req.minEdges && edges.length < req.minEdges) return '연결된 케이블 수가 부족합니다.';
  if (req.allEndLinked && ends.some((d) => edgeCountOf(edges, d.id) === 0)) return '연결되지 않은 단말이 있습니다.';
  if (req.allPcLinked && pcs.some((d) => edgeCountOf(edges, d.id) === 0)) return '연결되지 않은 PC가 있습니다.';
  if (req.allServerLinked && servers.some((d) => edgeCountOf(edges, d.id) === 0)) return '연결되지 않은 서버가 있습니다.';
  if (pcs.length + laptops.length === 0 || servers.length === 0) return '단말과 서버를 배치하세요.';
  return null;
}

function empty() { return { devices: [] as Device[], nodes: [] as Node[], edges: [] as Edge[] }; }
function from(devices: Device[], edges: Edge[] = [], positions?: Record<string, [number, number]>) {
  return {
    devices,
    nodes: devices.map((dev, i) => n(dev, positions?.[dev.id]?.[0] ?? 70 + (i % 5) * 170, positions?.[dev.id]?.[1] ?? 80 + Math.floor(i / 5) * 140)),
    edges,
  };
}



const missions: Mission[] = [
  { id: 1, title: '첫 연결', category: '기초', level: '쉬움', budget: 800, available: ['pc','switch','server'],
    description: 'PC 한 대와 서버 한 대를 같은 네트워크에서 통신하게 만드세요.',
    goals: ['PC 1대, 서버 1대, 스위치 1대', '같은 대역 IP 설정', 'PC에서 서버로 핑 성공'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:1,minServer:1,minSwitch:1,minEdges:2,allEndLinked:true,noRouter:true}); if(base) return base;
      const pc=ctx.devices.find(x=>x.type==='pc')!, sv=ctx.devices.find(x=>x.type==='server')!;
      if(!validIp(pc.ip)||!validIp(sv.ip)) return 'PC/서버 IP를 설정하세요.'; if(netOf(pc.ip)!==netOf(sv.ip)) return '같은 대역이어야 합니다.';
      if(!reachable(ctx.devices,ctx.edges,pc.id,sv.id)) return 'PC에서 서버로 경로가 없습니다.'; return null; } },
  { id: 2, title: '사무실 LAN', category: '기초', level: '쉬움', budget: 1000, available: ['pc','switch','server'],
    description: 'PC 세 대가 파일 서버에 접근할 수 있도록 네트워크를 구성하세요.',
    goals: ['PC 3대, 서버 1대', '모든 PC가 서버에 도달', 'IP 중복 없음'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:3,minServer:1,minSwitch:1,minEdges:4,allEndLinked:true,noRouter:true}); if(base) return base;
      const sv=ctx.devices.find(x=>x.type==='server')!; const ips=ctx.devices.filter((x)=>isEnd(x.type)).map(x=>x.ip.trim()); if(new Set(ips).size!==ips.length) return '중복 IP가 있습니다.';
      for(const pc of ctx.devices.filter(x=>x.type==='pc')){ if(!validIp(pc.ip)||netOf(pc.ip)!==netOf(sv.ip)) return `${pc.name}의 대역을 확인하세요.`; if(!reachable(ctx.devices,ctx.edges,pc.id,sv.id)) return `${pc.name}가 서버에 도달하지 못합니다.`; }
      return null; } },
  { id: 3, title: '노트북 추가', category: '기초', level: '쉬움', budget: 1120, available: ['pc','laptop','switch','server'],
    description: 'PC 2대와 노트북 1대가 같은 서버를 사용해야 합니다.',
    goals: ['PC 2대, 노트북 1대, 서버 1대', '모든 단말이 서버에 도달', '같은 대역 사용'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:2,minLaptop:1,minServer:1,minSwitch:1,minEdges:4,allEndLinked:true,noRouter:true}); if(base) return base;
      const sv=ctx.devices.find(x=>x.type==='server')!;
      for(const d of ctx.devices.filter(x=>x.type==='pc'||x.type==='laptop')){ if(!validIp(d.ip)||netOf(d.ip)!==netOf(sv.ip)) return `${d.name} 대역이 올바르지 않습니다.`; if(!reachable(ctx.devices,ctx.edges,d.id,sv.id)) return `${d.name} 연결 실패.`; }
      return null; } },
  { id: 4, title: '허브 실습', category: '기초', level: '쉬움', budget: 780, available: ['pc','hub','server'],
    description: '허브를 사용해 PC 두 대와 서버 한 대를 연결하세요.',
    goals: ['허브 1개 사용', 'PC 2대, 서버 1대', '모든 단말 통신'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:2,minServer:1,minHub:1,minEdges:3,allEndLinked:true,noRouter:true}); if(base) return base;
      const sv=ctx.devices.find(x=>x.type==='server')!; for(const pc of ctx.devices.filter(x=>x.type==='pc')){ if(!validIp(pc.ip)||netOf(pc.ip)!==netOf(sv.ip)) return 'IP 대역을 확인하세요.'; if(!reachable(ctx.devices,ctx.edges,pc.id,sv.id)) return '연결 경로를 확인하세요.'; }
      return null; } },
  { id: 5, title: '허브 대신 스위치', category: '기초', level: '보통', budget: 1000, available: ['pc','switch','hub','server'],
    description: 'PC 3대와 서버 1대를 연결하세요. 이번 환경에서는 허브를 사용하면 안 됩니다.',
    goals: ['스위치 사용', '허브 사용 금지', 'PC 3대 모두 서버 통신'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:3,minServer:1,minSwitch:1,minEdges:4,allEndLinked:true,noRouter:true,noHub:true}); if(base) return base;
      const sv=ctx.devices.find(x=>x.type==='server')!; for(const pc of ctx.devices.filter(x=>x.type==='pc')){ if(!validIp(pc.ip)||netOf(pc.ip)!==netOf(sv.ip)) return '대역 오류.'; if(!reachable(ctx.devices,ctx.edges,pc.id,sv.id)) return `${pc.name} 미연결.`; }
      return null; } },
  { id: 6, title: '이중 스위치', category: '기초', level: '보통', budget: 1400, available: ['pc','switch','server'],
    description: 'PC 네 대를 두 스위치에 나눠 연결하고, 모든 PC가 서버와 통신되게 하세요.',
    goals: ['스위치 2개', '스위치 간 업링크 연결', 'PC 4대 서버 접근'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:4,minServer:1,minSwitch:2,minEdges:6,allEndLinked:true,noRouter:true,noHub:true}); if(base) return base;
      const sw=ctx.devices.filter(x=>x.type==='switch'); if(!sw.some(a=>sw.some(b=>a.id!==b.id&&hasLink(ctx.edges,a.id,b.id)))) return '스위치끼리 연결하세요.';
      const sv=ctx.devices.find(x=>x.type==='server')!; for(const pc of ctx.devices.filter(x=>x.type==='pc')){ if(!validIp(pc.ip)||netOf(pc.ip)!==netOf(sv.ip)) return '같은 대역 사용 필요.'; if(!reachable(ctx.devices,ctx.edges,pc.id,sv.id)) return `${pc.name} 경로 없음.`; }
      return null; } },
  { id: 7, title: '이중 서버', category: '기초', level: '보통', budget: 1800, available: ['pc','laptop','switch','server'],
    description: 'PC 2대와 노트북 1대가 서버 2대 모두에 접근해야 합니다.',
    goals: ['서버 2대 모두 접근 가능', '단말 3대', 'IP 중복 없음'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:2,minLaptop:1,minServer:2,minSwitch:1,minEdges:5,allEndLinked:true,noRouter:true}); if(base) return base;
      const ends=ctx.devices.filter((x)=>isEnd(x.type)); const svs=ctx.devices.filter(x=>x.type==='server'); const ips=ends.map(x=>x.ip.trim());
      if(new Set(ips).size!==ips.length) return '중복 IP가 있습니다.'; const net=netOf(svs[0].ip); if(!net) return '서버 IP 설정 필요.';
      for(const d of ends){ if(!validIp(d.ip)||netOf(d.ip)!==net) return `${d.name} 대역 확인.`; }
      for(const c of ends.filter((x)=>x.type!=='server')) for(const sv of svs) if(!reachable(ctx.devices,ctx.edges,c.id,sv.id)) return `${c.name} -> ${sv.name} 경로 없음.`;
      return null; } },
  { id: 8, title: 'IP 충돌', category: '트러블슈팅', level: '보통', budget: 1000, available: ['pc','switch','server'],
    description: '네트워크에 IP 충돌이 있습니다. 문제를 찾아 고치세요.',
    goals: ['중복 IP 제거', '모든 PC가 서버에 도달', '기존 장비 유지'],
    setup: () => from([
      d('pc-01','PC-01','pc','192.168.1.10','255.255.255.0',''), d('pc-02','PC-02','pc','192.168.1.10','255.255.255.0',''),
      d('pc-03','PC-03','pc','192.168.1.12','255.255.255.0',''), d('switch-01','Switch-01','switch'),
      d('server-01','Server-01','server','192.168.1.20','255.255.255.0',''),
    ], [e('e1','pc-01','switch-01'),e('e2','pc-02','switch-01'),e('e3','pc-03','switch-01'),e('e4','switch-01','server-01')],
      {'pc-01':[80,60],'pc-02':[80,160],'pc-03':[80,260],'switch-01':[340,160],'server-01':[620,160]}),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:3,minServer:1,minSwitch:1,minEdges:4,allEndLinked:true,noRouter:true}); if(base) return base;
      const ips=ctx.devices.filter((x)=>isEnd(x.type)).map(x=>x.ip.trim()); if(new Set(ips).size!==ips.length) return '아직 중복 IP가 있습니다.';
      const sv=ctx.devices.find(x=>x.type==='server')!; for(const pc of ctx.devices.filter(x=>x.type==='pc')){ if(netOf(pc.ip)!==netOf(sv.ip)) return '대역 불일치.'; if(!reachable(ctx.devices,ctx.edges,pc.id,sv.id)) return '연결 확인 필요.'; }
      return null; } },
  { id: 9, title: '잘못된 대역', category: '트러블슈팅', level: '보통', budget: 800, available: ['pc','switch','server'],
    description: '한 PC만 서버와 통신하지 못합니다. 설정을 점검하세요.',
    goals: ['모든 PC가 서버에 도달', '같은 대역으로 수정', '연결 유지'],
    setup: () => from([
      d('pc-01','PC-01','pc','192.168.1.10','255.255.255.0',''), d('pc-02','PC-02','pc','192.168.2.11','255.255.255.0',''),
      d('switch-01','Switch-01','switch'), d('server-01','Server-01','server','192.168.1.20','255.255.255.0',''),
    ], [e('e1','pc-01','switch-01'),e('e2','pc-02','switch-01'),e('e3','switch-01','server-01')],
      {'pc-01':[100,90],'pc-02':[100,220],'switch-01':[360,160],'server-01':[620,160]}),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:2,minServer:1,minSwitch:1,minEdges:3,allEndLinked:true,noRouter:true}); if(base) return base;
      const sv=ctx.devices.find(x=>x.type==='server')!; for(const pc of ctx.devices.filter(x=>x.type==='pc')){ if(!validIp(pc.ip)||netOf(pc.ip)!==netOf(sv.ip)) return `${pc.name}의 대역이 서버와 다릅니다.`; if(!reachable(ctx.devices,ctx.edges,pc.id,sv.id)) return `${pc.name} 연결 오류.`; }
      return null; } },
  { id: 10, title: '빠진 케이블', category: '트러블슈팅', level: '보통', budget: 1600, available: ['pc','laptop','switch','server'],
    description: '일부 단말이 서버에 닿지 않습니다. 케이블과 주소를 점검하세요.',
    goals: ['모든 단말 서버 도달', '스위치 2개 모두 사용', 'IP 대역 통일'],
    setup: () => from([
      d('pc-01','PC-01','pc','192.168.1.10','255.255.255.0',''), d('pc-02','PC-02','pc','192.168.1.11','255.255.255.0',''),
      d('lap-01','LAP-01','laptop','192.168.1.12','255.255.255.0',''), d('switch-01','Switch-01','switch'), d('switch-02','Switch-02','switch'),
      d('server-01','Server-01','server','192.168.1.30','255.255.255.0',''),
    ], [e('e1','pc-01','switch-01'),e('e2','pc-02','switch-01'),e('e3','lap-01','switch-02'),e('e4','switch-01','server-01')],
      {'pc-01':[80,60],'pc-02':[80,160],'lap-01':[80,260],'switch-01':[320,120],'switch-02':[320,260],'server-01':[600,160]}),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:2,minLaptop:1,minServer:1,minSwitch:2,minEdges:5,allEndLinked:true,noRouter:true}); if(base) return base;
      const sv=ctx.devices.find(x=>x.type==='server')!; for(const c of ctx.devices.filter(x=>x.type==='pc'||x.type==='laptop')){ if(!validIp(c.ip)||netOf(c.ip)!==netOf(sv.ip)) return 'IP 대역 확인.'; if(!reachable(ctx.devices,ctx.edges,c.id,sv.id)) return `${c.name}가 서버에 도달하지 못합니다.`; }
      return null; } },

  { id: 11, title: '서로 다른 네트워크', category: '라우팅', level: '보통', budget: 1500, available: ['pc','switch','router','server'],
    description: '192.168.1.0/24의 PC와 10.0.0.0/24의 서버가 통신하게 만드세요.',
    goals: ['라우터 1개 사용', 'PC/서버 다른 대역', '기본 게이트웨이 설정'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:1,minServer:1,minSwitch:2,minRouter:1,minEdges:4,allEndLinked:true}); if(base) return base;
      const pc=ctx.devices.find(x=>x.type==='pc')!, sv=ctx.devices.find(x=>x.type==='server')!;
      if(netOf(pc.ip)===netOf(sv.ip)) return 'PC와 서버는 서로 다른 대역이어야 합니다.';
      if(!pc.gateway||!sv.gateway) return '기본 게이트웨이를 설정하세요.';
      if(!sameNet(pc.ip,pc.gateway)) return 'PC 게이트웨이가 PC 대역과 맞지 않습니다.';
      if(!sameNet(sv.ip,sv.gateway)) return '서버 게이트웨이가 서버 대역과 맞지 않습니다.';
      if(!reachable(ctx.devices,ctx.edges,pc.id,sv.id)) return '경로가 없습니다.'; 
      if(!pathIncludesType(ctx.devices,ctx.edges,pc.id,sv.id,'router')) return '라우터를 경유해야 합니다.';
      return null; } },
  { id: 12, title: '게이트웨이 누락', category: '라우팅', level: '보통', budget: 1500, available: ['pc','switch','router','server'],
    description: '장비는 배치되어 있습니다. 주소 설정을 완성해 통신시키세요.',
    goals: ['PC/서버에 올바른 게이트웨이 설정', '라우터 경유 통신'],
    setup: () => from([
      d('pc-01','PC-01','pc','192.168.10.10','255.255.255.0',''), d('switch-01','Switch-A','switch'), d('router-01','Router-01','router'),
      d('switch-02','Switch-B','switch'), d('server-01','Server-01','server','10.0.10.20','255.255.255.0',''),
    ], [], {'pc-01':[60,150],'switch-01':[230,150],'router-01':[400,150],'switch-02':[570,150],'server-01':[740,150]}),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:1,minServer:1,minSwitch:2,minRouter:1,minEdges:4,allEndLinked:true}); if(base) return base;
      const pc=byId(ctx.devices,'pc-01')!, sv=byId(ctx.devices,'server-01')!;
      if(pc.gateway!=='192.168.10.1') return 'PC 게이트웨이를 확인하세요.'; if(sv.gateway!=='10.0.10.1') return '서버 게이트웨이를 확인하세요.';
      if(!reachable(ctx.devices,ctx.edges,pc.id,sv.id)) return '연결 경로가 없습니다.'; if(!pathIncludesType(ctx.devices,ctx.edges,pc.id,sv.id,'router')) return '라우터를 경유해야 합니다.';
      return null; } },
  { id: 13, title: '두 부서 네트워크', category: '라우팅', level: '보통', budget: 1850, available: ['pc','switch','router','server'],
    description: '영업팀(192.168.1.0/24) PC 2대와 개발팀(10.0.0.0/24) 서버 1대를 연결하세요.',
    goals: ['영업팀 PC 2대 같은 대역', '개발팀 서버 다른 대역', '모든 PC가 서버에 도달'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:2,minServer:1,minSwitch:2,minRouter:1,minEdges:5,allEndLinked:true}); if(base) return base;
      const pcs=ctx.devices.filter(x=>x.type==='pc'); const sv=ctx.devices.find(x=>x.type==='server')!;
      const ok=pcs.every(p=>p.ip.startsWith('192.168.1.')&&p.gateway==='192.168.1.1'); if(!ok||!(sv.ip.startsWith('10.0.0.')&&sv.gateway==='10.0.0.1')) return '부서별 IP/게이트웨이를 확인하세요.';
      for(const pc of pcs){ if(!reachable(ctx.devices,ctx.edges,pc.id,sv.id)) return `${pc.name}가 서버에 도달하지 못합니다.`; if(!pathIncludesType(ctx.devices,ctx.edges,pc.id,sv.id,'router')) return '라우터 경유가 필요합니다.'; }
      return null; } },
  { id: 14, title: '잘못된 게이트웨이', category: '트러블슈팅', level: '보통', budget: 1500, available: ['pc','switch','router','server'],
    description: '라우터까지 연결되어 있지만 다른 네트워크로 패킷이 나가지 않습니다.',
    goals: ['게이트웨이 오류 수정', 'PC-서버 통신 성공'],
    setup: () => from([
      d('pc-01','PC-01','pc','192.168.1.10','255.255.255.0','192.168.1.254'), d('switch-01','Switch-A','switch'), d('router-01','Router-01','router'),
      d('switch-02','Switch-B','switch'), d('server-01','Server-01','server','10.0.0.20','255.255.255.0','10.0.0.1'),
    ], [e('e1','pc-01','switch-01'),e('e2','switch-01','router-01'),e('e3','router-01','switch-02'),e('e4','switch-02','server-01')],
      {'pc-01':[60,150],'switch-01':[230,150],'router-01':[400,150],'switch-02':[570,150],'server-01':[740,150]}),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:1,minServer:1,minSwitch:2,minRouter:1,minEdges:4,allEndLinked:true}); if(base) return base;
      const pc=byId(ctx.devices,'pc-01')!, sv=byId(ctx.devices,'server-01')!;
      if(pc.gateway!=='192.168.1.1') return 'PC 기본 게이트웨이가 잘못되었습니다.'; if(sv.gateway!=='10.0.0.1') return '서버 게이트웨이를 확인하세요.';
      if(!reachable(ctx.devices,ctx.edges,pc.id,sv.id)) return '경로가 없습니다.'; return null; } },
  { id: 15, title: '빠진 라우터 링크', category: '트러블슈팅', level: '보통', budget: 1500, available: ['pc','switch','router','server'],
    description: '주소는 맞는 것 같은데 통신이 되지 않습니다. 물리 연결을 점검하세요.',
    goals: ['빠진 연결 복구', '라우터 경유 통신 성공'],
    setup: () => from([
      d('pc-01','PC-01','pc','192.168.1.10','255.255.255.0','192.168.1.1'), d('switch-01','Switch-A','switch'), d('router-01','Router-01','router'),
      d('switch-02','Switch-B','switch'), d('server-01','Server-01','server','10.0.0.20','255.255.255.0','10.0.0.1'),
    ], [e('e1','pc-01','switch-01'),e('e2','switch-01','router-01'),e('e4','switch-02','server-01')],
      {'pc-01':[60,150],'switch-01':[230,150],'router-01':[400,150],'switch-02':[570,150],'server-01':[740,150]}),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:1,minServer:1,minSwitch:2,minRouter:1,minEdges:4,allEndLinked:true}); if(base) return base;
      const pc=byId(ctx.devices,'pc-01')!, sv=byId(ctx.devices,'server-01')!;
      if(pc.gateway!=='192.168.1.1'||sv.gateway!=='10.0.0.1') return '게이트웨이 설정을 확인하세요.';
      if(!reachable(ctx.devices,ctx.edges,pc.id,sv.id)) return '아직 경로가 없습니다.'; if(!pathIncludesType(ctx.devices,ctx.edges,pc.id,sv.id,'router')) return '라우터를 경유해야 합니다.';
      return null; } },
  { id: 16, title: '서버 네트워크 오류', category: '트러블슈팅', level: '어려움', budget: 1500, available: ['pc','switch','router','server'],
    description: 'PC 설정은 정상입니다. 서버 쪽 설정과 연결을 점검하세요.',
    goals: ['서버 IP/게이트웨이 수정', '통신 성공'],
    setup: () => from([
      d('pc-01','PC-01','pc','192.168.1.10','255.255.255.0','192.168.1.1'), d('switch-01','Switch-A','switch'), d('router-01','Router-01','router'),
      d('switch-02','Switch-B','switch'), d('server-01','Server-01','server','10.0.1.20','255.255.255.0','10.0.0.1'),
    ], [e('e1','pc-01','switch-01'),e('e2','switch-01','router-01'),e('e3','router-01','switch-02'),e('e4','switch-02','server-01')],
      {'pc-01':[60,150],'switch-01':[230,150],'router-01':[400,150],'switch-02':[570,150],'server-01':[740,150]}),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:1,minServer:1,minSwitch:2,minRouter:1,minEdges:4,allEndLinked:true}); if(base) return base;
      const sv=byId(ctx.devices,'server-01')!; if(!sv.ip.startsWith('10.0.0.')||sv.gateway!=='10.0.0.1') return '서버 IP 또는 게이트웨이가 잘못되었습니다.';
      const pc=byId(ctx.devices,'pc-01')!; if(!reachable(ctx.devices,ctx.edges,pc.id,sv.id)) return '경로를 확인하세요.'; return null; } },
  { id: 17, title: '원격 지사', category: '라우팅', level: '어려움', budget: 2200, available: ['pc','switch','router','server'],
    description: '본사(192.168.1.0/24) PC 2대와 지사(172.16.0.0/24) 서버 2대를 연결하세요.',
    goals: ['본사 PC 2대 / 지사 서버 2대', '서로 다른 대역', '모든 PC가 두 서버에 도달'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:2,minServer:2,minSwitch:2,minRouter:1,minEdges:6,allEndLinked:true}); if(base) return base;
      const pcs=ctx.devices.filter(x=>x.type==='pc'); const svs=ctx.devices.filter(x=>x.type==='server');
      const okP=pcs.filter(p=>p.ip.startsWith('192.168.1.')&&p.gateway==='192.168.1.1'); const okS=svs.filter(s=>s.ip.startsWith('172.16.0.')&&s.gateway==='172.16.0.1');
      if(okP.length<2||okS.length<2) return '본사/지사 대역 및 게이트웨이를 확인하세요.';
      for(const pc of okP) for(const sv of okS){ if(!reachable(ctx.devices,ctx.edges,pc.id,sv.id)) return `${pc.name}가 ${sv.name}에 도달하지 못합니다.`; if(!pathIncludesType(ctx.devices,ctx.edges,pc.id,sv.id,'router')) return '라우터 경유가 필요합니다.'; }
      return null; } },
  { id: 18, title: '세 네트워크', category: '라우팅', level: '어려움', budget: 2350, available: ['pc','switch','router','server'],
    description: '세 개의 서로 다른 /24 네트워크를 하나의 라우터로 연결하세요. 각 네트워크에는 단말이 1대 이상 있어야 합니다.',
    goals: ['서로 다른 네트워크 3개', '각 네트워크 1대 이상', '모든 단말 상호 경로 존재'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minEnd:3,minServer:1,minSwitch:3,minRouter:1,minEdges:6,allEndLinked:true}); if(base) return base;
      const ends=ctx.devices.filter((x)=>isEnd(x.type)); const nets=new Map<string,Device[]>();
      for(const d of ends){ if(!validIp(d.ip)||!d.gateway) return '모든 단말에 IP/게이트웨이를 설정하세요.'; if(!sameNet(d.ip,d.gateway)) return `${d.name}의 게이트웨이가 대역과 맞지 않습니다.`; const n=netOf(d.ip); nets.set(n,[...(nets.get(n)||[]),d]); }
      if(nets.size<3) return '서로 다른 네트워크 3개가 필요합니다.';
      for(const a of ends) for(const b of ends){ if(a.id===b.id) continue; if(netOf(a.ip)===netOf(b.ip)) continue; if(!reachable(ctx.devices,ctx.edges,a.id,b.id)) return `${a.name}와 ${b.name} 사이 경로가 없습니다.`; }
      return null; } },
  { id: 19, title: '공용 서버', category: '라우팅', level: '어려움', budget: 2200, available: ['pc','laptop','switch','router','server'],
    description: '두 부서(192.168.1.0/24, 192.168.2.0/24)의 단말이 공용 서버(10.0.0.0/24)에 접근해야 합니다.',
    goals: ['두 부서 단말 각 1대 이상', '공용 서버 10.0.0.0/24', '모든 단말이 서버에 도달'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minEnd:3,minServer:1,minSwitch:3,minRouter:1,minEdges:6,allEndLinked:true}); if(base) return base;
      const a=ctx.devices.filter(d=> (d.type==='pc'||d.type==='laptop') && d.ip.startsWith('192.168.1.') && d.gateway==='192.168.1.1');
      const b=ctx.devices.filter(d=> (d.type==='pc'||d.type==='laptop') && d.ip.startsWith('192.168.2.') && d.gateway==='192.168.2.1');
      const sv=ctx.devices.find(d=>d.type==='server' && d.ip.startsWith('10.0.0.') && d.gateway==='10.0.0.1');
      if(a.length<1||b.length<1||!sv) return '부서/서버 대역 구성을 확인하세요.';
      for(const c of [...a,...b]) if(!reachable(ctx.devices,ctx.edges,c.id,sv.id)) return `${c.name}가 서버에 도달하지 못합니다.`;
      return null; } },
  { id: 20, title: '방화벽 도입', category: '보안', level: '어려움', budget: 1850, available: ['pc','switch','router','firewall','server'],
    description: '외부 PC(192.168.1.0/24)와 내부 서버(10.0.0.0/24) 사이에 방화벽을 배치하세요. 통신은 방화벽을 경유해야 합니다.',
    goals: ['방화벽 1개 사용', 'PC-서버 통신 성공', '경로에 방화벽 포함'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:1,minServer:1,minSwitch:2,minFirewall:1,minRouter:1,minEdges:5,allEndLinked:true}); if(base) return base;
      const pc=ctx.devices.find(x=>x.type==='pc')!, sv=ctx.devices.find(x=>x.type==='server')!;
      if(!sameNet(pc.ip,pc.gateway)||!sameNet(sv.ip,sv.gateway)||netOf(pc.ip)===netOf(sv.ip)) return 'IP/게이트웨이 구성을 확인하세요.';
      if(!reachable(ctx.devices,ctx.edges,pc.id,sv.id)) return 'PC에서 서버로 경로가 없습니다.';
      if(!pathIncludesType(ctx.devices,ctx.edges,pc.id,sv.id,'firewall')) return '통신 경로에 방화벽이 포함되어야 합니다.';
      return null; } },
  { id: 21, title: 'DMZ 개념', category: '보안', level: '어려움', budget: 2550, available: ['pc','laptop','switch','router','firewall','server'],
    description: '내부망 PC/노트북(192.168.10.0/24)과 DMZ 서버(172.16.10.0/24)를 방화벽으로 분리해 연결하세요.',
    goals: ['내부 단말 2대 이상', 'DMZ 서버 1대', '방화벽 경유 통신'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minEnd:3,minServer:1,minSwitch:2,minFirewall:1,minRouter:1,minEdges:6,allEndLinked:true}); if(base) return base;
      const inners=ctx.devices.filter(d=>(d.type==='pc'||d.type==='laptop')&&d.ip.startsWith('192.168.10.')&&d.gateway==='192.168.10.1');
      const dmz=ctx.devices.filter(d=>d.type==='server'&&d.ip.startsWith('172.16.10.')&&d.gateway==='172.16.10.1');
      if(inners.length<2||dmz.length<1) return '내부망/DMZ 대역과 게이트웨이를 확인하세요.';
      for(const c of inners) for(const s of dmz){ if(!reachable(ctx.devices,ctx.edges,c.id,s.id)) return `${c.name}가 ${s.name}에 도달하지 못합니다.`; if(!pathIncludesType(ctx.devices,ctx.edges,c.id,s.id,'firewall')) return '방화벽을 경유해야 합니다.'; }
      return null; } },
  { id: 22, title: '이중 방어선', category: '보안', level: '어려움', budget: 3300, available: ['pc','laptop','switch','router','firewall','server'],
    description: '외부 사용자망(192.168.1.0/24)과 내부 서버망(10.0.0.0/24) 사이에 방화벽 2개를 배치하세요.',
    goals: ['방화벽 2개', '단말 3대 이상, 서버 1대 이상', '경로에 방화벽 2개 포함'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minEnd:4,minServer:1,minSwitch:2,minFirewall:2,minRouter:1,minEdges:8,allEndLinked:true}); if(base) return base;
      const clients=ctx.devices.filter(d=>(d.type==='pc'||d.type==='laptop')&&d.ip.startsWith('192.168.1.')&&d.gateway==='192.168.1.1');
      const sv=ctx.devices.find(d=>d.type==='server'&&d.ip.startsWith('10.0.0.')&&d.gateway==='10.0.0.1');
      if(clients.length<2||!sv) return '네트워크 대역/게이트웨이를 확인하세요.';
      for(const c of clients){ const p=pathBetween(ctx.devices,ctx.edges,c.id,sv.id); if(!p) return `${c.name} 경로가 없습니다.`; const fwCount=p.filter(id=>ctx.devices.find(d=>d.id===id)?.type==='firewall').length; if(fwCount<2) return '경로에 방화벽 2개가 포함되어야 합니다.'; }
      return null; } },
  { id: 23, title: 'DNS 서버 설정', category: '서비스', level: '어려움', budget: 1200, available: ['pc','laptop','switch','server'],
    description: '클라이언트 3대가 DNS 역할의 서버를 사용하도록 구성하세요. 모든 클라이언트의 DNS는 서버 IP를 가리켜야 합니다.',
    goals: ['단말 3대, 서버 1대', '같은 대역 통신', '클라이언트 DNS 값 = 서버 IP'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minEnd:4,minServer:1,minSwitch:1,minEdges:4,allEndLinked:true,noRouter:true}); if(base) return base;
      const sv=ctx.devices.find(x=>x.type==='server')!; if(!validIp(sv.ip)) return '서버 IP를 설정하세요.';
      for(const c of ctx.devices.filter(x=>x.type==='pc'||x.type==='laptop')){ if(!validIp(c.ip)||netOf(c.ip)!==netOf(sv.ip)) return `${c.name} 대역을 확인하세요.`; if(c.dns!==sv.ip) return `${c.name}의 DNS가 서버 IP와 일치해야 합니다.`; if(!reachable(ctx.devices,ctx.edges,c.id,sv.id)) return `${c.name}가 서버에 도달하지 못합니다.`; }
      return null; } },
  { id: 24, title: 'DNS 장애', category: '트러블슈팅', level: '어려움', budget: 1200, available: ['pc','laptop','switch','server'],
    description: '네트워크는 연결되어 있지만 이름 해석 설정이 잘못되었습니다. DNS 설정을 고치세요.',
    goals: ['모든 클라이언트 DNS 수정', '서버 통신 정상'],
    setup: () => from([
      d('pc-01','PC-01','pc','192.168.1.10','255.255.255.0','','192.168.1.99'), d('pc-02','PC-02','pc','192.168.1.11','255.255.255.0','','192.168.1.99'),
      d('lap-01','LAP-01','laptop','192.168.1.12','255.255.255.0','','192.168.1.20'), d('switch-01','Switch-01','switch'),
      d('server-01','Server-01','server','192.168.1.20','255.255.255.0','','192.168.1.20'),
    ], [e('e1','pc-01','switch-01'),e('e2','pc-02','switch-01'),e('e3','lap-01','switch-01'),e('e4','switch-01','server-01')],
      {'pc-01':[80,60],'pc-02':[80,150],'lap-01':[80,240],'switch-01':[360,150],'server-01':[640,150]}),
    check: (ctx) => {
      const base = checkBasic(ctx,{minEnd:4,minServer:1,minSwitch:1,minEdges:4,allEndLinked:true,noRouter:true}); if(base) return base;
      const sv=byId(ctx.devices,'server-01')!; if(sv.dns!==sv.ip) return '서버 DNS 값도 서버 IP를 가리키게 하세요.';
      for(const c of ctx.devices.filter(x=>x.type==='pc'||x.type==='laptop')){ if(c.dns!==sv.ip) return `${c.name}의 DNS 설정이 올바르지 않습니다.`; if(!reachable(ctx.devices,ctx.edges,c.id,sv.id)) return `${c.name} 연결 확인.`; }
      return null; } },
  { id: 25, title: '사무실 + DNS', category: '서비스', level: '어려움', budget: 1850, available: ['pc','laptop','switch','router','server'],
    description: '사무실(192.168.0.0/24) 단말 3대가 서버실(10.0.0.0/24) DNS 서버를 사용하도록 구성하세요.',
    goals: ['라우터 경유 통신', '단말 3대의 DNS = 서버 IP', '서버 IP는 10.0.0.53'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minEnd:4,minServer:1,minSwitch:2,minRouter:1,minEdges:6,allEndLinked:true}); if(base) return base;
      const sv=ctx.devices.find(x=>x.type==='server'&&x.ip==='10.0.0.53'&&x.gateway==='10.0.0.1');
      if(!sv) return '서버는 10.0.0.53/게이트웨이 10.0.0.1 이어야 합니다.';
      const clients=ctx.devices.filter(x=>(x.type==='pc'||x.type==='laptop')&&x.ip.startsWith('192.168.0.')&&x.gateway==='192.168.0.1');
      if(clients.length<3) return '사무실 단말 3대를 192.168.0.0/24에 배치하세요.';
      for(const c of clients){ if(c.dns!=='10.0.0.53') return `${c.name} DNS를 10.0.0.53으로 설정하세요.`; if(!reachable(ctx.devices,ctx.edges,c.id,sv.id)) return `${c.name}가 서버에 도달하지 못합니다.`; if(!pathIncludesType(ctx.devices,ctx.edges,c.id,sv.id,'router')) return '라우터 경유가 필요합니다.'; }
      return null; } },
  { id: 26, title: '소규모 지점망', category: '실전', level: '어려움', budget: 2400, available: ['pc','laptop','switch','router','server'],
    description: '지점 A(192.168.1.0/24)에 PC 2대, 지점 B(192.168.2.0/24)에 노트북 1대와 PC 1대, 공용 서버(10.0.0.0/24) 1대를 구성하세요.',
    goals: ['지점 A/B/서버망 3개', '모든 단말이 서버 접근', 'IP/게이트웨이 정확성'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minPc:3,minLaptop:1,minServer:1,minSwitch:3,minRouter:1,minEdges:7,allEndLinked:true}); if(base) return base;
      const a=ctx.devices.filter(d=>d.type==='pc'&&d.ip.startsWith('192.168.1.')&&d.gateway==='192.168.1.1');
      const b=ctx.devices.filter(d=>(d.type==='pc'||d.type==='laptop')&&d.ip.startsWith('192.168.2.')&&d.gateway==='192.168.2.1');
      const sv=ctx.devices.find(d=>d.type==='server'&&d.ip.startsWith('10.0.0.')&&d.gateway==='10.0.0.1');
      if(a.length<2||b.length<2||!sv) return '지점/서버망 구성을 다시 확인하세요.';
      const hasLaptop=b.some(x=>x.type==='laptop'); if(!hasLaptop) return '지점 B에는 노트북이 포함되어야 합니다.';
      for(const c of [...a,...b]) if(!reachable(ctx.devices,ctx.edges,c.id,sv.id)) return `${c.name}가 서버에 도달하지 못합니다.`;
      return null; } },
  { id: 27, title: '내부망 분리', category: '실전', level: '어려움', budget: 2600, available: ['pc','laptop','switch','router','server'],
    description: '개발망(192.168.10.0/24)과 운영망(192.168.20.0/24)을 분리하고, 두 망 모두 서버망(10.10.0.0/24)의 서버에 접근하게 하세요.',
    goals: ['개발망 2대, 운영망 2대, 서버 1대', '3개 네트워크', '모든 클라이언트가 서버 도달'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minEnd:5,minServer:1,minSwitch:3,minRouter:1,minEdges:8,allEndLinked:true}); if(base) return base;
      const dev=ctx.devices.filter(d=>(d.type==='pc'||d.type==='laptop')&&d.ip.startsWith('192.168.10.')&&d.gateway==='192.168.10.1');
      const ops=ctx.devices.filter(d=>(d.type==='pc'||d.type==='laptop')&&d.ip.startsWith('192.168.20.')&&d.gateway==='192.168.20.1');
      const sv=ctx.devices.find(d=>d.type==='server'&&d.ip.startsWith('10.10.0.')&&d.gateway==='10.10.0.1');
      if(dev.length<2||ops.length<2||!sv) return '개발망/운영망/서버망 조건을 확인하세요.';
      for(const c of [...dev,...ops]) if(!reachable(ctx.devices,ctx.edges,c.id,sv.id)) return `${c.name}가 서버에 도달하지 못합니다.`;
      return null; } },
  { id: 28, title: '장애 복구', category: '트러블슈팅', level: '어려움', budget: 2200, available: ['pc','laptop','switch','router','server'],
    description: '지점 네트워크가 장애 상태입니다. 주소, 게이트웨이, 연결 문제를 모두 해결하세요.',
    goals: ['모든 클라이언트가 서버 도달', '잘못된 주소/게이트웨이 수정', '필요한 연결 복구'],
    setup: () => from([
      d('pc-01','PC-01','pc','192.168.1.10','255.255.255.0','192.168.1.1'), d('pc-02','PC-02','pc','192.168.1.11','255.255.255.0','192.168.1.254'),
      d('lap-01','LAP-01','laptop','192.168.2.10','255.255.255.0','192.168.2.1'), d('switch-01','Switch-A','switch'), d('switch-02','Switch-B','switch'),
      d('router-01','Router-01','router'), d('server-01','Server-01','server','10.0.0.20','255.255.255.0','10.0.0.1'),
    ], [e('e1','pc-01','switch-01'),e('e2','pc-02','switch-01'),e('e3','switch-01','router-01'),e('e4','router-01','switch-02'),e('e5','lap-01','switch-02')],
      {'pc-01':[60,60],'pc-02':[60,160],'lap-01':[60,260],'switch-01':[260,120],'router-01':[430,180],'switch-02':[600,240],'server-01':[760,120]}),
    check: (ctx) => {
      const base = checkBasic(ctx,{minEnd:4,minServer:1,minSwitch:2,minRouter:1,minEdges:6,allEndLinked:true}); if(base) return base;
      const sv=byId(ctx.devices,'server-01')!; if(!sv.ip.startsWith('10.0.0.')||sv.gateway!=='10.0.0.1') return '서버 설정을 확인하세요.';
      const clients=ctx.devices.filter(x=>x.type==='pc'||x.type==='laptop');
      for(const c of clients){ if(!validIp(c.ip)||!validIp(c.gateway)||!sameNet(c.ip,c.gateway)) return `${c.name}의 IP/게이트웨이를 확인하세요.`; if(netOf(c.ip)===netOf(sv.ip)) return `${c.name}는 서버와 다른 대역이어야 합니다.`; if(!reachable(ctx.devices,ctx.edges,c.id,sv.id)) return `${c.name}가 서버에 도달하지 못합니다.`; }
      return null; } },
  { id: 29, title: '보안 구역 포함 구축', category: '실전', level: '어려움', budget: 3200, available: ['pc','laptop','switch','router','firewall','server'],
    description: '사무망(192.168.1.0/24) 단말 3대가 방화벽을 지나 서버망(10.0.0.0/24)의 서버 2대에 접근하도록 구성하세요.',
    goals: ['사무망 단말 3대', '서버망 서버 2대', '모든 경로에 방화벽 포함', 'DNS는 서버 IP 지정'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minEnd:5,minServer:2,minSwitch:2,minRouter:1,minFirewall:1,minEdges:8,allEndLinked:true}); if(base) return base;
      const clients=ctx.devices.filter(d=>(d.type==='pc'||d.type==='laptop')&&d.ip.startsWith('192.168.1.')&&d.gateway==='192.168.1.1');
      const svs=ctx.devices.filter(d=>d.type==='server'&&d.ip.startsWith('10.0.0.')&&d.gateway==='10.0.0.1');
      if(clients.length<3||svs.length<2) return '사무망/서버망 구성을 확인하세요.';
      for(const c of clients){ if(!svs.some(s=>s.ip===c.dns)) return `${c.name}의 DNS는 서버망 서버 IP 중 하나여야 합니다.`; for(const sv of svs){ if(!reachable(ctx.devices,ctx.edges,c.id,sv.id)) return `${c.name} -> ${sv.name} 경로 없음.`; if(!pathIncludesType(ctx.devices,ctx.edges,c.id,sv.id,'firewall')) return '방화벽 경유가 필요합니다.'; } }
      return null; } },
  { id: 30, title: '종합 구축 시험', category: '실전', level: '어려움', budget: 3900, available: ['pc','laptop','switch','hub','router','firewall','server'],
    description: '다음 요구사항을 모두 만족하는 소규모 기업 네트워크를 구축하세요.',
    goals: ['사무망(192.168.1.0/24) 단말 3대 이상', '서버망(10.0.0.0/24) 서버 2대 이상(DNS 포함)', '라우터 1개 + 방화벽 1개 이상', '모든 클라이언트가 모든 서버에 도달하고 DNS 설정이 올바름'],
    setup: () => empty(),
    check: (ctx) => {
      const base = checkBasic(ctx,{minEnd:5,minServer:2,minSwitch:2,minRouter:1,minFirewall:1,minEdges:9,allEndLinked:true}); if(base) return base;
      const clients=ctx.devices.filter(d=>(d.type==='pc'||d.type==='laptop')&&d.ip.startsWith('192.168.1.')&&d.gateway==='192.168.1.1');
      const svs=ctx.devices.filter(d=>d.type==='server'&&d.ip.startsWith('10.0.0.')&&d.gateway==='10.0.0.1');
      if(clients.length<3||svs.length<2) return '사무망 단말 3대, 서버망 서버 2대를 구성하세요.';
      const ips=ctx.devices.filter((x)=>isEnd(x.type)).map(x=>x.ip); if(new Set(ips).size!==ips.length) return '중복 IP가 있습니다.';
      for(const c of clients){ if(!svs.some(s=>s.ip===c.dns)) return `${c.name}의 DNS를 서버망 서버 IP로 설정하세요.`; for(const sv of svs){ if(!reachable(ctx.devices,ctx.edges,c.id,sv.id)) return `${c.name} -> ${sv.name} 연결 실패.`; if(!pathIncludesType(ctx.devices,ctx.edges,c.id,sv.id,'firewall')) return '모든 서버 접근 경로에 방화벽이 있어야 합니다.'; if(!pathIncludesType(ctx.devices,ctx.edges,c.id,sv.id,'router')) return '라우터를 경유해야 합니다.'; } }
      return null; } },
];

function DeviceNode({ data, selected }: NodeProps & { data: { device: Device } }) {
  const dev = data.device;
  const meta = catalog.find((x) => x.type === dev.type) ?? catalog[0];
  const Icon = meta.icon;
  return (
    <div className={`device-node ${meta.tint} ${selected ? 'selected' : ''}`}>
      <Handle type="target" position={Position.Left} />
      <div className={`node-icon ${meta.tint}`}><Icon size={18} /></div>
      <div className="node-copy">
        <strong>{dev.name}</strong>
        <small>{meta.label} · {dev.status === 'online' ? '온라인' : '오프라인'}</small>
      </div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
const nodeTypes = { device: DeviceNode };

export default function App() {
  const [missionId, setMissionId] = useState(() => {
    const saved = Number(localStorage.getItem('netops-mission') || 1);
    return missions.some((m) => m.id === saved) ? saved : 1;
  });
  const mission = missions.find((m) => m.id === missionId) ?? missions[0];
  const setup = useMemo(() => mission.setup(), [missionId]);
  const [nodes, setNodes, onNodesChange] = useNodesState(setup.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(setup.edges);
  const [devices, setDevices] = useState<Device[]>(setup.devices);
  const [selected, setSelected] = useState('');
  const [logs, setLogs] = useState<string[]>([`${now()}  실습실 준비 완료.`, `${now()}  왼쪽 목록에서 미션을 선택하세요.`]);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState('');
  const [completed, setCompleted] = useState<number[]>(() => readCompleted());
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'todo' | 'done'>('all');
  const flowRef = useRef<ReactFlowInstance | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const pendingPos = useRef<{ x: number; y: number } | null>(null);
  const runTimers = useRef<number[]>([]);

  const selectedDevice = devices.find((d) => d.id === selected) ?? null;
  const selectedMeta = selectedDevice ? catalog.find((c) => c.type === selectedDevice.type) : null;
  const budget = devices.reduce((s, d) => s + d.price, 0);

  const clearRunTimers = () => { runTimers.current.forEach((t) => window.clearTimeout(t)); runTimers.current = []; };
  useEffect(() => () => clearRunTimers(), []);

  const loadMission = (id: number) => {
    clearRunTimers();
    const m = missions.find((x) => x.id === id) ?? missions[0];
    const s = m.setup();
    setMissionId(m.id);
    localStorage.setItem('netops-mission', String(m.id));
    setNodes(s.nodes);
    setEdges(s.edges);
    setDevices(s.devices);
    setSelected(s.devices[0]?.id ?? '');
    setNotice('');
    setRunning(false);
    setLogs([`${now()}  ${m.id}번 "${m.title}" 미션을 불러왔습니다.`, `${now()}  제시문을 읽고 네트워크를 구성하세요.`]);
  };

  useEffect(() => { loadMission(missionId); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const syncNodeDevice = (id: string, patch: Partial<Device>) => {
    setNodes((ns) => ns.map((node) => {
      if (node.id !== id) return node;
      const nodeDevice = (node.data as { device: Device }).device;
      return { ...node, data: { device: { ...nodeDevice, ...patch } } };
    }));
  };

  const updateDevice = (key: keyof Device, value: string) => {
    if (!selected) return;
    setDevices((ds) => ds.map((dev) => (dev.id === selected ? { ...dev, [key]: value } : dev)));
    syncNodeDevice(selected, { [key]: value } as Partial<Device>);
  };

  const onConnect = useCallback((c: Connection) => {
    if (!c.source || !c.target || c.source === c.target) return;
    setEdges((es) => addEdge({ ...c, type: 'smoothstep', animated: false, style: { stroke: '#5b86ad', strokeWidth: 2 } }, es));
  }, [setEdges]);

  const placeDevice = (type: DeviceType, position: { x: number; y: number }) => {
    const item = catalog.find((x) => x.type === type);
    if (!item) return;
    const count = devices.filter((x) => x.type === type).length + 1;
    const id = `${type}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const end = isEnd(type);
    const dev: Device = {
      id,
      name: `${prefixOf(type)}-${String(count).padStart(2, '0')}`,
      type,
      ip: type === 'pc' || type === 'laptop' ? `192.168.1.${10 + count}` : type === 'server' ? `192.168.1.${20 + count}` : '',
      mask: end ? '255.255.255.0' : '',
      gateway: '',
      dns: type === 'server' ? '192.168.1.53' : '',
      price: item.price,
      status: 'online',
    };
    setDevices((x) => [...x, dev]);
    setNodes((ns) => [...ns, { id, type: 'device', position, data: { device: dev } }]);
    setSelected(id);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const type = e.dataTransfer.getData('type') as DeviceType;
    if (!type || !flowRef.current) return;
    placeDevice(type, flowRef.current.screenToFlowPosition({ x: e.clientX - 40, y: e.clientY - 20 }));
  };

  const onPaletteClick = (type: DeviceType) => {
    if (pendingPos.current) { placeDevice(type, pendingPos.current); pendingPos.current = null; return; }
    if (flowRef.current && canvasRef.current) {
      const bounds = canvasRef.current.getBoundingClientRect();
      placeDevice(type, flowRef.current.screenToFlowPosition({ x: bounds.left + bounds.width / 2 - 40, y: bounds.top + bounds.height / 2 - 20 }));
    }
  };

  const onPaneClick = useCallback((e: any) => {
    if (flowRef.current) pendingPos.current = flowRef.current.screenToFlowPosition({ x: e.clientX, y: e.clientY });
  }, []);

  const deleteSelected = () => {
    if (!selectedDevice) return;
    setDevices((ds) => ds.filter((d) => d.id !== selectedDevice.id));
    setNodes((ns) => ns.filter((n) => n.id !== selectedDevice.id));
    setEdges((es) => es.filter((ed) => ed.source !== selectedDevice.id && ed.target !== selectedDevice.id));
    const next = devices.find((d) => d.id !== selectedDevice.id);
    setSelected(next?.id ?? '');
  };

  const reset = () => loadMission(missionId);

  const simulate = () => {
    if (running) return;
    clearRunTimers();
    setRunning(true);
    setNotice('');
    const source = devices.find((d) => d.type === 'pc');
    const target = devices.find((d) => d.type === 'server');
    const t = now();
    setLogs((l) => [
      ...l,
      `${t}  제출 시작: ${mission.id}번 ${mission.title}`,
      `${t}  점검: 장비 ${devices.length}개, 연결 ${edges.length}개, 예산 $${budget}/$${mission.budget}`,
      `${t}  패킷 테스트: ${source?.ip || 'PC 없음'} -> ${target?.ip || '서버 없음'}`,
    ]);
    const timer = window.setTimeout(() => {
      const err = mission.check({ devices, edges, budget, total: mission.budget });
      if (!err) {
        const next = Array.from(new Set([...completed, mission.id])).sort((a, b) => a - b);
        setCompleted(next);
        localStorage.setItem('netops-completed', JSON.stringify(next));
        setLogs((l) => [...l, `${now()}  결과: 정답`, `${now()}  ${mission.title} 조건을 만족했습니다.`]);
        setNotice('정답입니다. 다음 미션을 선택하세요.');
      } else {
        setLogs((l) => [...l, `${now()}  결과: 오답`, `${now()}  이유: ${err}`]);
        setNotice(`오답: ${err}`);
      }
      setRunning(false);
    }, 500);
    runTimers.current.push(timer);
  };

  useEffect(() => {
    const el = document.querySelector('.console-lines');
    if (el) el.scrollTop = el.scrollHeight;
  }, [logs]);

  useEffect(() => {
    if (!nodes.some((n) => n.id === selected)) setSelected(nodes[0]?.id ?? '');
  }, [nodes, selected]);

  const visibleMissions = missions.filter((m) => {
    const q = query.trim().toLowerCase();
    const match = !q || String(m.id).includes(q) || m.title.toLowerCase().includes(q) || m.category.includes(q);
    const done = completed.includes(m.id);
    const pass = filter === 'all' ? true : filter === 'done' ? done : !done;
    return match && pass;
  });

  const solvedCount = missions.filter((m) => completed.includes(m.id)).length;

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark"><Network size={18} /></div>
          <div><b>NETOPS</b><span>네트워크 실습 문제집</span></div>
        </div>
        <div className="top-links">
          <span className="active">문제</span>
          <span>채점 현황</span>
          <span>내 제출</span>
        </div>
        <div className="top-user">해결 {solvedCount} / {missions.length}</div>
      </header>

      <section className="workspace">
        <aside className="left-panel">
          <div className="panel-block">
            <div className="panel-heading"><span>문제 목록</span><small>미션 {missions.length}개</small></div>
            <div className="filters">
              <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>전체</button>
              <button className={filter === 'todo' ? 'active' : ''} onClick={() => setFilter('todo')}>안 푼 문제</button>
              <button className={filter === 'done' ? 'active' : ''} onClick={() => setFilter('done')}>푼 문제</button>
            </div>
            <input className="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="문제 번호, 제목 검색" />
          </div>
          <div className="problem-list">
            <div className="problem-head"><span>상태</span><span>#</span><span>제목</span><span>분류</span></div>
            {visibleMissions.map((m) => {
              const done = completed.includes(m.id);
              return (
                <button key={m.id} className={`problem-row ${m.id === missionId ? 'selected' : ''}`} onClick={() => loadMission(m.id)}>
                  <span className={`state ${done ? 'done' : ''}`}>{done ? <CheckCircle2 size={15} /> : <Circle size={15} />}</span>
                  <span className="num">{m.id}</span>
                  <span className="title">{m.title}</span>
                  <span className="cat">{m.category}</span>
                </button>
              );
            })}
          </div>
        </aside>

        <section className="canvas-wrap">
          <div className="problem-doc">
            <div className="doc-title-row">
              <div>
                <div className="doc-id">{mission.id}번</div>
                <h1>{mission.title}</h1>
              </div>
              <div className="doc-meta">
                <span>난이도 {mission.level}</span>
                <span>예산 ${mission.budget}</span>
                <span>분류 {mission.category}</span>
              </div>
            </div>
            <div className="doc-cols">
              <div className="doc-block">
                <h3>문제</h3>
                <p>{mission.description}</p>
              </div>
              <div className="doc-block">
                <h3>조건</h3>
                <ul>{mission.goals.map((g) => <li key={g}>{g}</li>)}</ul>
              </div>
              <div className="doc-block">
                <h3>사용 가능 장비</h3>
                <div className="chips">{mission.available.map((a) => <span key={a} className="chip">{catalog.find((c) => c.type === a)?.label}</span>)}</div>
              </div>
            </div>
          </div>

          <div className="canvas-toolbar">
            <div>
              <span className="eyebrow">작업 공간</span>
              <strong>네트워크 구성</strong>
            </div>
            <div className="canvas-tools">
              <span><Cable size={15} /> 연결 {edges.length}</span>
              <span><Cpu size={15} /> 장비 {devices.length}</span>
              <span className={budget > mission.budget ? 'over' : ''}>예산 ${budget} / ${mission.budget}</span>
              <button onClick={reset}><RotateCcw size={14} /> 초기화</button>
            </div>
          </div>

          <div className="canvas-body">
            <div className="palette-bar">
              {catalog.filter((x) => mission.available.includes(x.type)).map((x) => {
                const Icon = x.icon;
                return (
                  <button key={x.type} className="palette-item" draggable onDragStart={(e) => e.dataTransfer.setData('type', x.type)} onClick={() => onPaletteClick(x.type)}>
                    <span className={`palette-icon ${x.tint}`}><Icon size={16} /></span>
                    <span className="palette-copy"><b>{x.label}</b><small>${x.price}</small></span>
                  </button>
                );
              })}
              <div className="palette-help">장비를 클릭하거나 캔버스로 드래그하세요. 노드를 드래그해 위치를 옮기고, 포트를 연결하세요.</div>
            </div>
            <div className="flow-area" ref={canvasRef} onDrop={onDrop} onDragOver={(e) => e.preventDefault()}>
              <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onNodeClick={(_, n) => setSelected(n.id)}
                onPaneClick={onPaneClick}
                onNodesDelete={(ns) => {
                  const ids = new Set(ns.map((n) => n.id));
                  setDevices((ds) => ds.filter((d) => !ids.has(d.id)));
                  setEdges((es) => es.filter((ed) => !ids.has(ed.source) && !ids.has(ed.target)));
                }}
                onInit={(instance) => { flowRef.current = instance; }}
                nodeTypes={nodeTypes}
                fitView
                deleteKeyCode={['Backspace', 'Delete']}
                proOptions={{ hideAttribution: true }}
              >
                <Background color="#cfd8df" gap={24} size={1} />
                <Controls />
              </ReactFlow>
            </div>
          </div>
        </section>

        <aside className="right-panel">
          <div className="panel-heading"><span>장비 설정</span><small>{selectedDevice ? selectedDevice.name : '선택 안 됨'}</small></div>
          {selectedDevice ? (
            <div className="inspector">
              <div className="inspector-device">
                <div className={`node-icon ${selectedMeta?.tint ?? 'cyan'}`}>{selectedMeta ? <selectedMeta.icon size={18} /> : <Cpu size={18} />}</div>
                <div><b>{selectedDevice.name}</b><small>{selectedMeta?.label}</small></div>
              </div>
              {isEnd(selectedDevice.type) ? (
                <>
                  <label>IP 주소<input value={selectedDevice.ip} onChange={(e) => updateDevice('ip', e.target.value)} placeholder="예: 192.168.1.10" /></label>
                  <label>서브넷 마스크<input value={selectedDevice.mask} onChange={(e) => updateDevice('mask', e.target.value)} placeholder="255.255.255.0" /></label>
                  <label>기본 게이트웨이<input value={selectedDevice.gateway} onChange={(e) => updateDevice('gateway', e.target.value)} placeholder="예: 192.168.1.1" /></label>
                  <label>DNS 서버<input value={selectedDevice.dns} onChange={(e) => updateDevice('dns', e.target.value)} placeholder="예: 10.0.0.53" /></label>
                </>
              ) : (
                <p className="inspector-note">{labelOf(selectedDevice.type)}은(는) 네트워크 연결 장비입니다. 이 실습에서는 IP를 직접 설정하지 않습니다.</p>
              )}
              <div className="inspector-actions">
                <button className="delete-button" onClick={deleteSelected}>장비 삭제</button>
              </div>
            </div>
          ) : (
            <div className="empty-inspector">캔버스에서 장비를 선택하면 설정을 편집할 수 있습니다.</div>
          )}

          <div className="submit-box">
            <div className="panel-heading"><span>제출</span><small>시뮬레이션 채점</small></div>
            <p className="submit-copy">구성이 끝나면 제출하세요. 서버는 연결, 주소, 예산 조건을 검사합니다.</p>
            <div className="submit-actions">
              <button className="simulate" onClick={simulate} disabled={running}><Play size={15} fill="currentColor" />{running ? '채점 중...' : '제출 / 채점'}</button>
              <button className="secondary" onClick={() => {
                const idx = missions.findIndex((m) => m.id === missionId);
                if (idx < missions.length - 1) loadMission(missions[idx + 1].id);
              }}><span>다음 문제</span><ChevronLeft size={14} style={{ transform: 'rotate(180deg)' }} /></button>
            </div>
            {notice && <div className={`result ${notice.startsWith('정답') ? 'good' : 'bad'}`}>{notice.startsWith('정답') ? <CheckCircle2 size={15} /> : <XCircle size={15} />}<span>{notice}</span></div>}
          </div>
        </aside>
      </section>

      <section className="bottom-console">
        <div className="console-head">
          <div><b>채점 로그</b><span>제출 결과와 오류 이유가 여기에 표시됩니다.</span></div>
          <button onClick={() => setLogs([`${now()}  로그를 지웠습니다.`])}>지우기</button>
        </div>
        <div className="console-lines">
          {logs.map((l, i) => {
            const time = l.slice(0, 8);
            const rest = l.slice(10);
            return <div key={`${i}-${l.slice(0, 24)}`} className={l.includes('정답') ? 'success' : l.includes('오답') || l.includes('이유:') ? 'error' : ''}><span>{time}</span>{rest}</div>;
          })}
        </div>
      </section>
    </main>
  );
}
