import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  addEdge,
  useEdgesState,
  useNodesState,
  Handle,
  MarkerType,
  Position,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
  type ReactFlowInstance,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { advancedChallenges, checkSettings, type NetworkDeviceType, type Setting } from './advancedChallenges';
import { devopsChallenges } from './devopsChallenges';
import { ExercisePanel } from './ExercisePanel';
import { checkExercise, exerciseLabels, type Exercise, type ExerciseAnswer } from './exercises';
import { practicalChallenges } from './practicalChallenges';
import { TIME_ATTACK_SIZE, formatRecord, formatTime, readTimeAttack, saveTimeAttack, solveTimeAttackProblem, startTimeAttack, type TimeAttack } from './timeAttack';
import { awsChallenges, awsPlacements, type AwsDeviceType, type AwsLinks, type AwsPlacement, type AwsRole } from './awsChallenges';
import {
  Boxes,
  Box,
  Cloud,
  Database,
  Inbox,
  ListTree,
  Zap,
  Timer,
  Cable,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Laptop,
  Monitor,
  Network,
  Play,
  RotateCcw,
  Search,
  Router as RouterIcon,
  Server,
  Shield,
  XCircle,
} from 'lucide-react';

type DeviceType = NetworkDeviceType | AwsDeviceType;
type Device = { id: string; name: string; type: DeviceType; ip: string; mask: string; gateway: string; dns: string; price: number; status: 'online' | 'offline'; placement?: AwsPlacement };
type Mission = {
  id: number;
  title: string;
  category: string;
  level: '쉬움' | '보통' | '어려움';
  budget: number;
  available: DeviceType[];
  description: string;
  goals: string[];
  evidence?: string[];
  aws?: true;
  settings?: Setting[];
  exercise?: Exercise;
  canvas?: boolean;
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
  { type: 'aws-client', label: '외부 사용자', price: 0, icon: Monitor, tint: 'gray', hint: '웹 요청 출발점' },
  { type: 'aws-alb', label: 'Application Load Balancer', price: 0, icon: Network, tint: 'violet', hint: '웹 요청 분산' },
  { type: 'aws-ec2', label: 'Amazon EC2', price: 0, icon: Cpu, tint: 'amber', hint: '가상 서버' },
  { type: 'aws-route-table', label: '라우팅 테이블', price: 0, icon: ListTree, tint: 'violet', hint: '서브넷 경로 정의' },
  { type: 'aws-s3-endpoint', label: 'S3 게이트웨이 엔드포인트', price: 0, icon: Cloud, tint: 'teal', hint: 'VPC에서 S3로 비공개 연결' },
  { type: 'aws-nat', label: 'NAT Gateway', price: 0, icon: RouterIcon, tint: 'red', hint: '인터넷 송신 경로' },
  { type: 'aws-s3', label: 'Amazon S3', price: 0, icon: Database, tint: 'green', hint: '객체 스토리지' },
  { type: 'aws-orders', label: '주문 API', price: 0, icon: Boxes, tint: 'gray', hint: '주문 메시지 생성' },
  { type: 'aws-sqs', label: 'Amazon SQS', price: 0, icon: Inbox, tint: 'violet', hint: '처리 대기열' },
  { type: 'aws-dlq', label: 'SQS DLQ', price: 0, icon: Inbox, tint: 'red', hint: '반복 실패 메시지 보관' },
  { type: 'aws-lambda', label: 'AWS Lambda', price: 0, icon: Zap, tint: 'amber', hint: '메시지 처리 함수' },
  { type: 'aws-cloudfront', label: 'Amazon CloudFront', price: 0, icon: Cloud, tint: 'cyan', hint: '엣지 콘텐츠 배포' },
  { type: 'aws-rds', label: 'Amazon RDS', price: 0, icon: Database, tint: 'violet', hint: '관계형 데이터베이스' },
  { type: 'aws-rds-replica', label: 'RDS 읽기 복제본', price: 0, icon: Database, tint: 'teal', hint: '비동기 읽기 복제' },
  { type: 'aws-sns', label: 'Amazon SNS', price: 0, icon: Inbox, tint: 'violet', hint: '발행·구독 토픽' },
  { type: 'aws-scheduler', label: 'EventBridge Scheduler', price: 0, icon: ListTree, tint: 'amber', hint: '예약된 호출' },
  { type: 'aws-step-functions', label: 'AWS Step Functions', price: 0, icon: ListTree, tint: 'teal', hint: '상태 머신' },
  { type: 'aws-efs', label: 'Amazon EFS', price: 0, icon: Database, tint: 'green', hint: '공용 NFS 파일 시스템' },
  { type: 'aws-efs-target', label: 'EFS 마운트 대상', price: 0, icon: Network, tint: 'teal', hint: 'AZ별 NFS 액세스' },
  { type: 'aws-office', label: '본사망', price: 0, icon: Network, tint: 'gray', hint: '온프레미스 네트워크' },
  { type: 'aws-vpc', label: 'Amazon VPC', price: 0, icon: Boxes, tint: 'cyan', hint: '격리된 가상 네트워크' },
  { type: 'aws-tgw', label: 'Transit Gateway', price: 0, icon: Network, tint: 'violet', hint: '중앙 네트워크 허브' },
  { type: 'aws-vpn', label: 'Site-to-Site VPN', price: 0, icon: Shield, tint: 'teal', hint: '암호화 터널' },
  { type: 'aws-api-gateway', label: 'Amazon API Gateway', price: 0, icon: Cloud, tint: 'violet', hint: '관리형 API' },
  { type: 'aws-dynamodb', label: 'Amazon DynamoDB', price: 0, icon: Database, tint: 'cyan', hint: '키 기반 NoSQL 저장소' },
  { type: 'aws-secrets', label: 'AWS Secrets Manager', price: 0, icon: Shield, tint: 'green', hint: '비밀 보관 및 교체' },
  { type: 'aws-kms', label: 'AWS KMS', price: 0, icon: Shield, tint: 'amber', hint: '암호화 키 관리' },
  { type: 'aws-lifecycle', label: 'S3 Lifecycle', price: 0, icon: ListTree, tint: 'teal', hint: '객체 자동 전환 규칙' },
  { type: 'aws-glacier', label: 'S3 Glacier Deep Archive', price: 0, icon: Database, tint: 'cyan', hint: '장기 아카이브 계층' },
  { type: 'aws-waf', label: 'AWS WAF', price: 0, icon: Shield, tint: 'red', hint: '웹 요청 검사' },
];

function clone<T>(v: T): T { return JSON.parse(JSON.stringify(v)) as T; }
function now() { return new Date().toLocaleTimeString('ko-KR', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }); }
function readCompleted(): number[] {
  try { const raw = JSON.parse(localStorage.getItem('netops-completed') || '[]'); return Array.isArray(raw) ? raw.filter((x): x is number => typeof x === 'number') : []; } catch { return []; }
}

function priceOf(type: DeviceType) {
  return catalog.find((item) => item.type === type)?.price ?? 0;
}
function labelOf(type: DeviceType) {
  return catalog.find((c) => c.type === type)?.label ?? type;
}
function prefixOf(type: DeviceType) {
  if (type.startsWith('aws-')) return type.slice(4).toUpperCase();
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


function labPath(ctx: Ctx, source: string, target: string, excluded: string[] = []) {
  const devices = ctx.devices.filter((device) =>
    !excluded.includes(device.id) && (!isEnd(device.type) || device.id === source || device.id === target),
  );
  return reachable(devices, ctx.edges, source, target);
}

function checkLab(ctx: Ctx, required: string[]) {
  if (ctx.budget > ctx.total) return '예산을 초과했습니다.';
  const missing = required.find((id) => !byId(ctx.devices, id));
  return missing ? `기존 장비를 보존하세요. ${missing} 장비가 없습니다.` : null;
}

function ipv4Number(ip: string) {
  return ip.trim().split('.').reduce((value, octet) => value * 256 + Number(octet), 0);
}

function checkTopology(
  ctx: Ctx,
  roles: Record<string, { type: DeviceType; placement?: AwsRole['placement']; id?: string }>,
  links: AwsLinks,
  directed = true,
) {
  const nodes = new Map<string, Device>();
  const used = new Set<string>();
  for (const [label, role] of Object.entries(roles)) {
    const device = ctx.devices.find((candidate) =>
      !used.has(candidate.id) && candidate.type === role.type &&
      (!role.placement || candidate.placement === role.placement) && (!role.id || candidate.id === role.id),
    );
    if (!device) return `${label} 배치를 확인하세요.`;
    nodes.set(label, device);
    used.add(device.id);
  }
  if (used.size !== ctx.devices.length) return '요구사항에 없는 노드가 배치되어 있습니다.';
  for (const [source, target] of links) {
    const fromId = nodes.get(source)!.id;
    const toId = nodes.get(target)!.id;
    const connected = directed
      ? ctx.edges.some((edge) => edge.source === fromId && edge.target === toId)
      : hasLink(ctx.edges, fromId, toId);
    if (!connected) {
      return `${source}에서 ${target}(으)로 이어지는 연결을 확인하세요.`;
    }
  }
  return ctx.edges.length === links.length ? null : '요구사항에 없는 연결이 남아 있습니다.';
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
  { id: 9, title: '잘못된 대역', category: '트러블슈팅', level: '보통', budget: 900, available: ['pc','switch','server'],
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
      const pc=byId(ctx.devices,'pc-01'), sv=byId(ctx.devices,'server-01');
      if (!pc || !sv) return '기존 PC와 서버를 보존하세요.';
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
      const pc=byId(ctx.devices,'pc-01'), sv=byId(ctx.devices,'server-01');
      if (!pc || !sv) return '기존 PC와 서버를 보존하세요.';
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
      const pc=byId(ctx.devices,'pc-01'), sv=byId(ctx.devices,'server-01');
      if (!pc || !sv) return '기존 PC와 서버를 보존하세요.';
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
      const sv=byId(ctx.devices,'server-01'); if(!sv || !sv.ip.startsWith('10.0.0.')||sv.gateway!=='10.0.0.1') return '서버 IP 또는 게이트웨이가 잘못되었습니다.';
      const pc=byId(ctx.devices,'pc-01'); if(!pc || !reachable(ctx.devices,ctx.edges,pc.id,sv.id)) return '경로를 확인하세요.'; return null; } },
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
      const sv=byId(ctx.devices,'server-01'); if(!sv || sv.dns!==sv.ip) return '서버 DNS 값도 서버 IP를 가리키게 하세요.';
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
      const sv=byId(ctx.devices,'server-01'); if(!sv || !sv.ip.startsWith('10.0.0.')||sv.gateway!=='10.0.0.1') return '서버 설정을 확인하세요.';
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
  {
    id: 31, title: '주소 네 칸, 현장 두 곳', category: '서브넷', level: '어려움',
    budget: 1400, available: ['pc', 'switch', 'router', 'server'],
    description: '과학관 개관 직전, 전시실과 관제실에 10.44.0.0/24의 앞쪽만 배정됐습니다. 남은 주소는 다음 전시에 쓰기로 했으니, 두 팀의 수용 인원과 주소 예약표를 동시에 맞추세요.',
    goals: [
      '전시실은 50대, 관제실은 20대를 수용하는 각각의 최소 서브넷을 낮은 주소부터 빈틈없이 배정하세요.',
      '각 서브넷의 첫 번째 사용 가능 주소를 게이트웨이로 예약하세요. PC와 서버에는 같은 서브넷 안의 다른 사용 가능 주소를 입력하세요.',
      '기존 전시-PC와 관제-SRV는 라우터를 통해 연결하세요.',
    ],
    evidence: ['주소 배정 순서: 전시실 → 관제실. 전시실 대역은 10.44.0.0부터 시작합니다.', '수용 인원에는 게이트웨이 자리가 포함됩니다. 네트워크 주소와 브로드캐스트 주소는 호스트에 배정할 수 없습니다.'],
    setup: () => from([
      d('전시-PC', '전시-PC', 'pc', '10.44.0.10', '255.255.255.0'),
      d('전시-SW', '전시-SW', 'switch'),
      d('중앙-RTR', '중앙-RTR', 'router'),
      d('관제-SW', '관제-SW', 'switch'),
      d('관제-SRV', '관제-SRV', 'server', '10.44.0.63', '255.255.255.0'),
    ], [
      e('exhibit', '전시-PC', '전시-SW'), e('uplink', '전시-SW', '중앙-RTR'),
      e('control', '관제-SW', '관제-SRV'),
    ]),
    check: (ctx) => {
      const result = checkLab(ctx, ['전시-PC', '관제-SRV']);
      if (result) return result;
      const subnets = [
        { id: '전시-PC', network: '10.44.0.0', size: 64, mask: '255.255.255.192', gateway: '10.44.0.1' },
        { id: '관제-SRV', network: '10.44.0.64', size: 32, mask: '255.255.255.224', gateway: '10.44.0.65' },
      ];
      for (const subnet of subnets) {
        const device = byId(ctx.devices, subnet.id)!;
        if (device.mask.trim() !== subnet.mask) return `${device.name}의 서브넷 마스크가 수용 인원에 맞지 않습니다.`;
        const start = ipv4Number(subnet.network);
        const address = ipv4Number(device.ip);
        if (!validIp(device.ip) || address < start + 2 || address > start + subnet.size - 2) {
          return `${device.name}에 해당 서브넷의 사용 가능한 주소를 배정하세요.`;
        }
        if (device.gateway.trim() !== subnet.gateway) return `${device.name}의 게이트웨이 예약 주소를 확인하세요.`;
      }
      if (!labPath(ctx, '전시-PC', '관제-SRV')) return '전시실에서 관제실로 연결이 끊겨 있습니다.';
      const routers = ctx.devices.filter((device) => device.type === 'router').map((device) => device.id);
      return labPath(ctx, '전시-PC', '관제-SRV', routers) ? '라우터를 거치지 않는 경로가 남아 있습니다.' : null;
    },
  },
  {
    id: 32, title: '케이블 한 가닥이 끊긴다면', category: '장애 대비', level: '어려움',
    budget: 1000, available: ['pc', 'switch', 'server'],
    description: '제방의 수위 관측소는 새벽에도 데이터를 보내야 합니다. 현장 기록에 따르면 케이블 한 가닥에 장애가 난 적이 있습니다. 기존 장비로 이중 경로를 만들고 다음 단선에 대비하세요.',
    goals: [
      '관측-PC와 수집-SRV 사이 연결을 복구하세요.',
      '어느 케이블 한 가닥을 제거해도 관측-PC에서 수집-SRV에 도달해야 합니다.',
      '같은 두 장비 사이에는 케이블을 한 가닥만 연결하세요.',
    ],
    evidence: ['점검 대상은 케이블 단선입니다. 제출 시 연결을 하나씩 제외해 경로를 다시 검사합니다.'],
    setup: () => from([
      d('관측-PC', '관측-PC', 'pc', '10.32.0.10', '255.255.255.0'),
      d('동쪽-SW', '동쪽-SW', 'switch'),
      d('서쪽-SW', '서쪽-SW', 'switch'),
      d('수집-SRV', '수집-SRV', 'server', '10.32.0.20', '255.255.255.0'),
    ], [
      e('sensor-east', '관측-PC', '동쪽-SW'), e('east-collector', '동쪽-SW', '수집-SRV'),
    ], { '관측-PC': [50, 140], '동쪽-SW': [280, 50], '서쪽-SW': [280, 230], '수집-SRV': [510, 140] }),
    check: (ctx) => {
      const result = checkLab(ctx, ['관측-PC', '동쪽-SW', '서쪽-SW', '수집-SRV']);
      if (result) return result;
      const pairs = ctx.edges.map(({ source, target }) => JSON.stringify([source, target].sort()));
      if (new Set(pairs).size !== pairs.length) return '같은 장비 쌍에 연결된 중복 케이블을 제거하세요.';
      if (!labPath(ctx, '관측-PC', '수집-SRV')) return '관측-PC에서 수집-SRV로 연결이 끊겨 있습니다.';
      const failed = ctx.edges.find((edge) => !labPath({
        ...ctx, edges: ctx.edges.filter((other) => other.id !== edge.id),
      }, '관측-PC', '수집-SRV'));
      return failed ? `${failed.source} ↔ ${failed.target} 케이블이 끊기면 관측 데이터가 도착하지 않습니다.` : null;
    },
  },
  {
    id: 33, title: '주소로는 열리는 도서관', category: 'DNS 복구', level: '어려움',
    budget: 2200, available: ['pc', 'laptop', 'switch', 'router', 'server'],
    description: '디지털 도서관의 DNS 서버를 이전했습니다. 안내 데스크에서는 검색 서버에 IP로 접속할 수 있지만 이름으로는 열리지 않습니다. 열람실에서도 검색이 되도록 이전을 마무리하세요.',
    goals: [
      '안내-PC와 열람-PC는 기존 IP와 /24 마스크를 유지하고 각각 자기 대역의 .1을 게이트웨이로 사용하세요.',
      'DNS-SRV는 승인 주소 10.33.30.53/24와 게이트웨이 10.33.30.1을 사용하세요. 두 PC의 DNS 설정을 이 주소로 변경하세요.',
      '검색-SRV의 설정은 유지하세요. 두 PC에서 두 서버로 가는 경로가 있어야 하고, 모든 경로가 라우터를 지나야 합니다.',
    ],
    evidence: ['이전 전 DNS: 10.33.30.9. 승인된 새 주소: 10.33.30.53.', '안내-PC의 주소는 10.33.10.10, 열람-PC의 주소는 10.33.20.10입니다.'],
    setup: () => from([
      d('안내-PC', '안내-PC', 'pc', '10.33.10.10', '255.255.255.0', '10.33.10.1', '10.33.30.9'),
      d('열람-PC', '열람-PC', 'laptop', '10.33.20.10', '255.255.255.0', '10.33.20.254', '10.33.30.9'),
      d('도서관-RTR', '도서관-RTR', 'router'),
      d('서버실-SW', '서버실-SW', 'switch'),
      d('검색-SRV', '검색-SRV', 'server', '10.33.30.20', '255.255.255.0', '10.33.30.1'),
      d('DNS-SRV', 'DNS-SRV', 'server', '10.33.30.9', '255.255.255.0', '10.33.30.1'),
    ], [
      e('desk-router', '안내-PC', '도서관-RTR'), e('router-room', '도서관-RTR', '서버실-SW'),
      e('room-search', '서버실-SW', '검색-SRV'),
    ], { '안내-PC': [45, 50], '열람-PC': [45, 220], '도서관-RTR': [235, 120], '서버실-SW': [425, 120], '검색-SRV': [615, 50], 'DNS-SRV': [615, 220] }),
    check: (ctx) => {
      const result = checkLab(ctx, ['안내-PC', '열람-PC', 'DNS-SRV', '검색-SRV']);
      if (result) return result;
      const dns = byId(ctx.devices, 'DNS-SRV')!;
      const search = byId(ctx.devices, '검색-SRV')!;
      if (dns.ip !== '10.33.30.53' || dns.mask !== '255.255.255.0' || dns.gateway !== '10.33.30.1') return 'DNS-SRV의 이전 승인 설정을 확인하세요.';
      if (search.ip !== '10.33.30.20' || search.mask !== '255.255.255.0' || search.gateway !== '10.33.30.1') return '검색-SRV의 기존 주소 설정을 복원하세요.';
      const routers = ctx.devices.filter((device) => device.type === 'router').map((device) => device.id);
      for (const [id, subnet] of [['안내-PC', '10.33.10'], ['열람-PC', '10.33.20']]) {
        const client = byId(ctx.devices, id)!;
        if (client.ip !== `${subnet}.10` || client.mask !== '255.255.255.0' || client.gateway !== `${subnet}.1`) {
          return `${id}의 주소, 마스크, 게이트웨이를 확인하세요.`;
        }
        if (client.dns !== dns.ip) return `${id}의 DNS가 이전 주소를 가리키거나 비어 있습니다.`;
        for (const server of [dns, search]) {
          if (!labPath(ctx, id, server.id)) return `${id}에서 ${server.name}까지 케이블 경로가 없습니다.`;
          if (labPath(ctx, id, server.id, routers)) return `${id}에서 ${server.name}까지 라우터 우회 경로가 있습니다.`;
        }
      }
      return null;
    },
  },
  {
    id: 34, title: 'Mirai 의심 경보: 야간 관제', category: '사고 대응', level: '어려움',
    budget: 2200, available: ['pc', 'switch', 'firewall', 'server'],
    description: '가상의 DDoS 대응 훈련입니다. 카메라와 녹화 장비가 감염 의심 대상으로 분류됐습니다. 장비를 보존해 격리망에서 조사하고, 방문 안내와 정상 센서 수집은 계속 운영하세요.',
    goals: [
      'CAM-07과 NVR-02를 제거하지 말고 조사-SRV와 같은 격리망으로 옮기세요.',
      '조사-SRV에서 방문-PC, 정상센서-PC, 안내-SRV로 연결되는 물리 경로가 없어야 합니다.',
      '방문-PC와 정상센서-PC는 모두 안내-SRV에 연결하되 운영 방화벽 FW-운영을 반드시 지나야 합니다.',
    ],
    evidence: ['격리 대상: CAM-07, NVR-02. 정상으로 확인된 장비: 정상센서-PC.', '격리망에 운영망으로 통하는 연결이 하나라도 남으면 훈련 실패입니다.'],
    setup: () => from([
      d('방문-PC', '방문-PC', 'pc'), d('정상센서-PC', '정상센서-PC', 'pc'),
      d('CAM-07', 'CAM-07', 'pc'), d('NVR-02', 'NVR-02', 'pc'),
      d('운영-SW', '운영-SW', 'switch'), d('격리-SW', '격리-SW', 'switch'),
      d('FW-운영', 'FW-운영', 'firewall'), d('안내-SRV', '안내-SRV', 'server'),
      d('조사-SRV', '조사-SRV', 'server'),
    ], [
      e('visitor', '방문-PC', '운영-SW'), e('sensor', '정상센서-PC', '운영-SW'),
      e('camera', 'CAM-07', '운영-SW'), e('recorder', 'NVR-02', '운영-SW'),
      e('operations', '운영-SW', 'FW-운영'), e('portal', 'FW-운영', '안내-SRV'),
      e('forensics', '격리-SW', '조사-SRV'),
    ], { '방문-PC': [30, 25], '정상센서-PC': [30, 125], 'CAM-07': [30, 225], 'NVR-02': [30, 325], '운영-SW': [255, 75], '격리-SW': [255, 275], 'FW-운영': [465, 75], '안내-SRV': [680, 75], '조사-SRV': [465, 275] }),
    check: (ctx) => {
      const quarantine = ['CAM-07', 'NVR-02'];
      const clients = ['방문-PC', '정상센서-PC'];
      const production = [...clients, '안내-SRV', 'FW-운영'];
      const result = checkLab(ctx, [...quarantine, ...production, '조사-SRV']);
      if (result) return result;
      for (const id of quarantine) {
        if (!labPath(ctx, id, '조사-SRV')) return `${id}를 격리망에서 조사할 수 없습니다.`;
      }
      for (const isolated of [...quarantine, '조사-SRV']) {
        for (const online of production) {
          if (reachable(ctx.devices, ctx.edges, isolated, online)) return `${isolated} ↔ ${online} 사이 격리망 연결이 남아 있습니다.`;
        }
      }
      for (const client of clients) {
        if (!labPath(ctx, client, '안내-SRV')) return `${client}에서 안내 서비스에 접속할 수 없습니다.`;
        if (labPath(ctx, client, '안내-SRV', ['FW-운영'])) return `${client}의 운영 방화벽 우회 경로를 제거하세요.`;
      }
      return null;
    },
  },
  {
    id: 35, title: '방화벽을 지워도 열리는 문', category: '경계 감사', level: '어려움',
    budget: 2200, available: ['pc', 'switch', 'router', 'firewall', 'server'],
    description: '박물관 개관 전 감사에서 임시 점검 케이블이 남은 사실을 발견했습니다. 공개 안내는 그대로 유지하면서, 공개 구역에서 보존 서버로 향하는 모든 경로에 두 검문 지점을 복원하세요.',
    goals: [
      '공개-PC에서 안내-SRV와 보존-SRV에 모두 도달할 수 있어야 합니다.',
      'FW-입구를 제외하면 공개-PC에서 두 서버 모두에 도달할 수 없어야 합니다.',
      'FW-보존을 제외하면 공개-PC에서 안내-SRV에는 도달하고 보존-SRV에는 도달할 수 없어야 합니다.',
    ],
    evidence: ['감사 방식: 제출 토폴로지에서 각 방화벽을 하나씩 제외한 뒤 연결을 확인합니다.', '공지: 공개 안내 서버는 보존 구역의 점검과 관계없이 가동되어야 합니다.'],
    setup: () => from([
      d('공개-PC', '공개-PC', 'pc'), d('FW-입구', 'FW-입구', 'firewall'),
      d('공개-SW', '공개-SW', 'switch'), d('FW-보존', 'FW-보존', 'firewall'),
      d('보존-SRV', '보존-SRV', 'server'), d('안내-SRV', '안내-SRV', 'server'),
    ], [
      e('entry', '공개-PC', 'FW-입구'), e('entry-lobby', 'FW-입구', '공개-SW'),
      e('lobby-archive', '공개-SW', 'FW-보존'), e('archive', 'FW-보존', '보존-SRV'),
      e('guide', '공개-SW', '안내-SRV'), e('temporary', '공개-PC', '공개-SW'),
      e('inspection', '공개-SW', '보존-SRV'),
    ], { '공개-PC': [30, 160], 'FW-입구': [220, 160], '공개-SW': [410, 160], 'FW-보존': [600, 70], '보존-SRV': [790, 70], '안내-SRV': [600, 260] }),
    check: (ctx) => {
      const result = checkLab(ctx, ['공개-PC', '안내-SRV', '보존-SRV', 'FW-입구', 'FW-보존']);
      if (result) return result;
      for (const server of ['안내-SRV', '보존-SRV']) {
        if (!labPath(ctx, '공개-PC', server)) return `공개-PC에서 ${server}에 연결할 수 없습니다.`;
        if (labPath(ctx, '공개-PC', server, ['FW-입구'])) return `${server}로 이어지는 입구 방화벽 우회 경로가 있습니다.`;
      }
      if (labPath(ctx, '공개-PC', '보존-SRV', ['FW-보존'])) return '보존 구역에 방화벽을 우회하는 경로가 있습니다.';
      return labPath(ctx, '공개-PC', '안내-SRV', ['FW-보존']) ? null : '보존 방화벽이 없어도 안내 서버는 운영되어야 합니다.';
    },
  },
  {
    id: 36, title: 'AZ 하나가 멈춘 예매 오픈', category: 'AWS', level: '어려움', aws: true,
    budget: 0, available: ['aws-client', 'aws-alb', 'aws-ec2', 'aws-nat'],
    description: '공연 예매 오픈 직전입니다. 외부 요청을 받아야 하지만, 가용 영역 한 곳의 웹 인스턴스가 내려가도 다른 영역에서 예매를 받을 수 있어야 합니다.',
    goals: [
      '외부 사용자가 퍼블릭 Application Load Balancer를 통해 접속하게 하세요.',
      'EC2 두 대를 각각 AZ A와 AZ B의 프라이빗 서브넷에 배치하고, 로드 밸런서를 두 인스턴스에 연결하세요.',
      'EC2로 직접 들어오는 사용자 연결은 금지합니다.',
    ],
    evidence: ['이 문제의 ALB는 두 AZ의 퍼블릭 서브넷에 이미 활성화된 것으로 가정합니다. 화살표는 웹 요청 방향입니다.'],
    setup: () => from([d('visitor', '외부 사용자', 'aws-client')]),
    check: (ctx) => checkTopology(ctx, {
      '외부 사용자': { type: 'aws-client' },
      'Application Load Balancer': { type: 'aws-alb' },
      'AZ A 프라이빗 EC2': { type: 'aws-ec2', placement: 'private-a' },
      'AZ B 프라이빗 EC2': { type: 'aws-ec2', placement: 'private-b' },
    }, [['외부 사용자', 'Application Load Balancer'], ['Application Load Balancer', 'AZ A 프라이빗 EC2'], ['Application Load Balancer', 'AZ B 프라이빗 EC2']]),
  },
  {
    id: 37, title: '인터넷 없는 관측 자료 보관소', category: 'AWS', level: '어려움', aws: true,
    budget: 0, available: ['aws-ec2', 'aws-route-table', 'aws-s3-endpoint', 'aws-s3', 'aws-nat'],
    description: '연구소의 EC2가 같은 리전의 Amazon S3 버킷에 관측 자료를 보냅니다. 프라이빗 서브넷은 인터넷 송신 없이 운영해야 하고, S3에만 연결하면 됩니다.',
    goals: [
      'EC2를 AZ A의 프라이빗 서브넷에 배치하세요.',
      'EC2에서 이 서브넷의 라우팅 테이블로 연결하고, S3용 비공개 경로를 구성하세요.',
      '라우팅 테이블 다음에 S3 게이트웨이 엔드포인트를 연결하고, 엔드포인트에서 S3로 연결하세요.',
    ],
    evidence: ['화살표는 서비스 의존성을 나타냅니다. EC2에서 라우팅 테이블로 향하는 화살표는 프라이빗 서브넷의 테이블 연결을 뜻합니다.', 'NAT Gateway를 이용한 인터넷 경로는 연구소 정책상 허용되지 않습니다.'],
    setup: () => from([d('measurements', '관측 자료 버킷', 'aws-s3')], [], { measurements: [520, 100] }),
    check: (ctx) => checkTopology(ctx, {
      'AZ A 프라이빗 EC2': { type: 'aws-ec2', placement: 'private-a' },
      '라우팅 테이블': { type: 'aws-route-table' },
      'S3 게이트웨이 엔드포인트': { type: 'aws-s3-endpoint' },
      'Amazon S3': { type: 'aws-s3' },
    }, [['AZ A 프라이빗 EC2', '라우팅 테이블'], ['라우팅 테이블', 'S3 게이트웨이 엔드포인트'], ['S3 게이트웨이 엔드포인트', 'Amazon S3']]),
  },
  {
    id: 38, title: '한 주문이 대기열을 막는 밤', category: 'AWS', level: '어려움', aws: true,
    budget: 0, available: ['aws-orders', 'aws-sqs', 'aws-dlq', 'aws-lambda', 'aws-s3'],
    description: '굿즈 주문이 한꺼번에 들어옵니다. 주문을 받는 API와 처리 함수를 분리하고, 계속 실패하는 메시지는 운영팀이 따로 조사할 수 있게 보관하세요.',
    goals: [
      '주문 API에서 Amazon SQS 기본 큐로 메시지를 보내고, 기본 큐를 AWS Lambda의 이벤트 소스로 연결하세요.',
      '처리 재시도 한도를 넘은 메시지를 보관할 SQS DLQ를 배치하고, 기본 큐에서 DLQ로 연결하세요.',
      'DLQ 메시지는 처리 Lambda로 자동 전달하지 마세요.',
    ],
    evidence: ['화살표는 메시지 흐름과 큐의 실패 메시지 전달 설정을 나타냅니다. 재시도 횟수는 이 문제에서 설정하지 않습니다.'],
    setup: () => from([d('orders', '주문 API', 'aws-orders')]),
    check: (ctx) => checkTopology(ctx, {
      '주문 API': { type: 'aws-orders' },
      '기본 SQS 큐': { type: 'aws-sqs' },
      'AWS Lambda': { type: 'aws-lambda' },
      'SQS DLQ': { type: 'aws-dlq' },
    }, [['주문 API', '기본 SQS 큐'], ['기본 SQS 큐', 'AWS Lambda'], ['기본 SQS 큐', 'SQS DLQ']]),
  },
  ...awsChallenges.map(({ id, title, level, description, goals, evidence, roles, links, alternatives }): Mission => {
    const entries = Object.entries(roles);
    const [starterName, starterRole] = entries[0];
    return {
      id, title, level, description, goals, evidence, category: 'AWS', aws: true, budget: 0,
      available: [...new Set([...entries.map(([, role]) => role.type), ...alternatives])],
      setup: () => from([d('starter', starterName, starterRole.type)]),
      check: (ctx) => checkTopology(ctx, roles, links),
    };
  }),
  ...[...advancedChallenges, ...devopsChallenges].map(({ id, title, description, evidence, settings, category, aws, topology }): Mission => {
    const entries = Object.entries(topology?.nodes ?? {});
    const ids = Object.fromEntries(entries.map(([label], index) => [label, 'advanced-' + index]));
    const roles = Object.fromEntries(entries.map(([label, type]) => [
      label, { type, id: topology?.directed ? undefined : ids[label] },
    ]));
    return {
      id, title, description, evidence, category, settings, level: '어려움',
      aws: aws ? true : undefined,
      canvas: !!topology,
      budget: 0,
      available: topology?.directed ? [...new Set(entries.map(([, type]) => type))] : [],
      goals: [
        ...(topology ? [topology.directed ? '설명에 맞는 서비스를 캔버스에 연결하세요.' : '기존 노드를 유지하고 필요한 케이블을 연결하세요.'] : []),
        '현장 기록을 토대로 운영 설정의 모든 항목을 완성하세요.',
      ],
      setup: () => {
        if (!topology) return empty();
        const starters = topology.directed ? entries.slice(0, 1) : entries;
        const devices = starters.map(([label, type]) => d(ids[label], label, type));
        const edges = (topology.starterLinks ?? []).map(([source, target], index) => e('starter-' + index, ids[source], ids[target]));
        const positions: Record<string, [number, number]> | undefined = id === 51
          ? { 'advanced-0': [260, 45], 'advanced-1': [65, 200], 'advanced-2': [455, 200] }
          : undefined;
        const setup = from(devices, edges, positions);
        if (!topology.directed) setup.nodes.forEach((node) => { node.deletable = false; });
        return setup;
      },
      check: (ctx) => topology ? checkTopology(ctx, roles, topology.links, !!topology.directed) : null,
    };
  }),
  ...practicalChallenges.map((challenge): Mission => ({
    ...challenge, budget: 0, available: [], canvas: false, setup: empty, check: () => null,
  })),
];

function DeviceNode({ data, selected }: NodeProps & { data: { device: Device } }) {
  const dev = data.device;
  const placement = dev.placement ? awsPlacements[dev.placement] : '서브넷 미지정';
  const meta = catalog.find((x) => x.type === dev.type) ?? catalog[0];
  const Icon = meta.icon;
  return (
    <div className={`device-node ${meta.tint} ${selected ? 'selected' : ''}`}>
      <Handle type="target" position={Position.Left} />
      <div className={`node-icon ${meta.tint}`}><Icon size={18} /></div>
      <div className="node-copy">
        <strong>{dev.name}</strong>
        <small>{['aws-ec2', 'aws-efs-target'].includes(dev.type) ? placement : dev.type.startsWith('aws-') ? meta.label : `${meta.label} · ${dev.status === 'online' ? '온라인' : '오프라인'}`}</small>
      </div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
const nodeTypes = { device: DeviceNode };
const PAGE_SIZE = 10;
const missionIds = missions.map(({ id }) => id);
const TIME_ATTACK_ROUTE = '#time-attack';
const filters = [
  { value: 'all', label: '전체 문제' },
  { value: 'todo', label: '미해결' },
  { value: 'done', label: '해결' },
] as const;

function readMissionRoute(hash: string) {
  const match = hash.match(/^#problem-(\d+)$/);
  const id = match ? Number(match[1]) : null;
  return missions.some((mission) => mission.id === id) ? id : null;
}

function AttackClock({ startedAt }: { startedAt: number }) {
  const [clock, setClock] = useState(Date.now);
  useEffect(() => {
    setClock(Date.now());
    const interval = window.setInterval(() => setClock(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, [startedAt]);
  return <time role="timer" aria-label="경과 시간">{formatTime(clock - startedAt)}</time>;
}

export default function App() {
  const [hash, setHash] = useState(() => window.location.hash);
  const [timeAttack, setTimeAttack] = useState(() => readTimeAttack(missionIds));
  const isTimed = hash === TIME_ATTACK_ROUTE;
  const timedRun = isTimed ? timeAttack.active : null;
  const openId = timedRun ? timedRun.ids[timedRun.solved] : readMissionRoute(hash);
  const loadedInTimeAttack = useRef(isTimed);
  const [missionId, setMissionId] = useState(() => {
    if (openId !== null) return openId;
    const saved = Number(localStorage.getItem('netops-mission') || 1);
    return missions.some((m) => m.id === saved) ? saved : 1;
  });
  const mission = missions.find((m) => m.id === missionId) ?? missions[0];
  const setup = useMemo(() => mission.setup(), [missionId]);
  const [nodes, setNodes, onNodesChange] = useNodesState(setup.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(setup.edges);
  const [devices, setDevices] = useState<Device[]>(setup.devices);
  const [selected, setSelected] = useState('');
  const [configuration, setConfiguration] = useState<Record<string, string>>({});
  const [exerciseAnswer, setExerciseAnswer] = useState<ExerciseAnswer>({});
  const hasCanvas = mission.canvas !== false;
  const [logs, setLogs] = useState<string[]>([`${now()}  실습실 준비 완료.`, `${now()}  문제 목록에서 미션을 선택하세요.`]);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState('');
  const [completed, setCompleted] = useState<number[]>(() => readCompleted());
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'todo' | 'done'>('all');
  const [page, setPage] = useState(1);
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
    pendingPos.current = null;
    const m = missions.find((x) => x.id === id) ?? missions[0];
    const s = m.setup();
    setMissionId(m.id);
    loadedInTimeAttack.current = isTimed;
    if (!isTimed) localStorage.setItem('netops-mission', String(m.id));
    setNodes(s.nodes);
    setEdges(s.edges);
    setDevices(s.devices);
    setConfiguration({});
    setExerciseAnswer(m.exercise?.kind === 'config' ? { text: m.exercise.initial } : {});
    setSelected(s.devices[0]?.id ?? '');
    setNotice('');
    setRunning(false);
    setLogs([`${now()}  ${m.id}번 "${m.title}" 미션을 불러왔습니다.`, `${now()}  제시문을 읽고 네트워크를 구성하세요.`]);
  };

  useEffect(() => {
    const onRouteChange = () => {
      clearRunTimers();
      setRunning(false);
      setHash(window.location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onRouteChange);
    return () => window.removeEventListener('hashchange', onRouteChange);
  }, []);

  useEffect(() => {
    loadMission(missionId);
  }, []);

  useEffect(() => {
    if (openId !== null && (openId !== missionId || loadedInTimeAttack.current !== isTimed)) {
      loadMission(openId);
    }
  }, [openId, missionId, isTimed]);

  const updateTimeAttack = (next: TimeAttack, finished = false) => {
    setTimeAttack(saveTimeAttack(next, finished));
  };

  const beginTimedRun = () => {
    const next = startTimeAttack(timeAttack, missionIds, Date.now());
    if (!next.active) return;
    loadMission(next.active.ids[0]);
    updateTimeAttack(next);
    window.scrollTo(0, 0);
  };

  const endTimedRun = () => {
    clearRunTimers();
    setRunning(false);
    updateTimeAttack({ ...timeAttack, active: null });
    window.scrollTo(0, 0);
  };

  const syncNodeDevice = (id: string, patch: Partial<Device>) => {
    setNodes((ns) => ns.map((node) => {
      if (node.id !== id) return node;
      const nodeDevice = (node.data as { device: Device }).device;
      return { ...node, data: { device: { ...nodeDevice, ...patch } } };
    }));
  };

  const updateDevice = (patch: Partial<Device>) => {
    if (!selected) return;
    setDevices((ds) => ds.map((dev) => (dev.id === selected ? { ...dev, ...patch } : dev)));
    syncNodeDevice(selected, patch);
  };

  const onConnect = useCallback((c: Connection) => {
    if (!c.source || !c.target || c.source === c.target) return;
    setEdges((es) => addEdge({
      ...c,
      type: 'smoothstep',
      style: { stroke: '#5b86ad', strokeWidth: 2 },
      markerEnd: mission.aws ? { type: MarkerType.ArrowClosed, color: '#5b86ad' } : undefined,
    }, es));
  }, [mission.aws, setEdges]);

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
    if (mission.aws) {
      const slots = Array.from({ length: nodes.length * 4 + 1 }, (_, index) => ({
        x: 40 + index % 3 * 220,
        y: 65 + Math.floor(index / 3) * 100,
      }));
      const position = slots.find(({ x, y }) =>
        nodes.every((node) => Math.abs(node.position.x - x) >= 190 || Math.abs(node.position.y - y) >= 52),
      );
      if (position) placeDevice(type, position);
      return;
    }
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
    const submittedAt = Date.now();
    const t = now();
    setLogs((l) => [
      ...l,
      `${t}  제출 시작: ${mission.id}번 ${mission.title}`,
      mission.exercise
        ? `${t}  ${exerciseLabels[mission.exercise.kind]} 답안 검사`
        : mission.settings
        ? `${t}  운영 설정 검사${hasCanvas ? ` · 연결 ${edges.length}개` : ''}`
        : mission.aws
        ? `${t}  AWS 구성 검사: 노드 ${devices.length}개, 연결 ${edges.length}개`
        : `${t}  점검: 장비 ${devices.length}개, 연결 ${edges.length}개, 예산 $${budget}/$${mission.budget}`,
      ...(mission.aws || mission.settings || mission.exercise ? [] : [`${t}  패킷 테스트: ${source?.ip || 'PC 없음'} -> ${target?.ip || '서버 없음'}`]),
    ]);
    const timer = window.setTimeout(() => {
      const err = (mission.exercise && checkExercise(mission.exercise, exerciseAnswer))
        ?? (mission.settings && checkSettings(mission.settings, configuration))
        ?? mission.check({ devices, edges, budget, total: mission.budget });
      if (!err) {
        const next = Array.from(new Set([...completed, mission.id])).sort((a, b) => a - b);
        setCompleted(next);
        localStorage.setItem('netops-completed', JSON.stringify(next));
        setLogs((l) => [...l, `${now()}  결과: 정답`, `${now()}  ${mission.title} 조건을 만족했습니다.`]);
        if (timedRun) {
          const nextRun = solveTimeAttackProblem(timeAttack, mission.id, submittedAt);
          updateTimeAttack(nextRun, nextRun.active === null);
          window.scrollTo(0, 0);
        } else {
          setNotice('정답입니다. 다음 미션을 선택하세요.');
        }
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
  }, [logs, openId]);

  useEffect(() => {
    if (!nodes.some((n) => n.id === selected)) setSelected(nodes[0]?.id ?? '');
  }, [nodes, selected]);

  const visibleMissions = missions.filter((m) => {
    const q = query.trim().toLowerCase();
    const typeLabel = m.exercise ? exerciseLabels[m.exercise.kind] : '';
    const match = !q || [String(m.id), m.title, m.category, typeLabel].some((value) => value.toLowerCase().includes(q));
    const done = completed.includes(m.id);
    const pass = filter === 'all' ? true : filter === 'done' ? done : !done;
    return match && pass;
  });

  const solvedCount = missions.filter((m) => completed.includes(m.id)).length;

  const pageCount = Math.max(1, Math.ceil(visibleMissions.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const offset = (currentPage - 1) * PAGE_SIZE;
  const pageMissions = visibleMissions.slice(offset, offset + PAGE_SIZE);
  const nextMission = isTimed ? undefined : missions[missions.findIndex((m) => m.id === missionId) + 1];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="container masthead">
          <a className="brand" href="#problems">
            <span className="brand-mark"><Network size={22} aria-hidden="true" /></span>
            <b>NetOps</b>
          </a>
          <nav className="top-links" aria-label="주 메뉴">
            <a href="#problems" aria-current={!isTimed && openId === null ? 'page' : undefined}>문제 목록</a>
            <a href={TIME_ATTACK_ROUTE} aria-current={isTimed ? 'page' : undefined}>타임어택</a>
          </nav>
          <div className="top-user"><CheckCircle2 size={16} aria-hidden="true" /> 해결 <strong>{solvedCount}</strong><span>/ {missions.length}</span></div>
        </div>
      </header>

      <div className="location-bar">
        <nav className="container location" aria-label="현재 위치">
          <a href="#problems">문제집</a>
          <ChevronRight size={13} aria-hidden="true" />
          {isTimed ? <span aria-current="page">타임어택</span> : openId === null ? <span aria-current="page">문제 목록</span> : <>
            <a href="#problems">문제 목록</a>
            <ChevronRight size={13} aria-hidden="true" />
            <span aria-current="page">{openId}번 문제</span>
          </>}
        </nav>
      </div>

      {isTimed && !timedRun ? (
        <main className="container attack-home">
          <div className="directory-heading">
            <h1>타임어택</h1>
            <p>무작위로 뽑힌 {TIME_ATTACK_SIZE}문제를 순서대로 풀어보세요. 마지막 정답을 제출할 때 시간이 기록됩니다. 다른 화면을 봐도 시간은 계속 흐릅니다.</p>
          </div>
          <dl className="attack-records">
            <div><dt>최고 기록</dt><dd>{timeAttack.best === null ? '기록 없음' : formatRecord(timeAttack.best)}</dd></div>
            <div><dt>최근 기록</dt><dd>{timeAttack.latest === null ? '기록 없음' : formatRecord(timeAttack.latest)}</dd></div>
          </dl>
          <button className="simulate attack-start" onClick={beginTimedRun}><Play size={15} aria-hidden="true" />{timeAttack.latest === null ? '타임어택 시작' : '다시 도전'}</button>
        </main>
      ) : openId === null ? (
        <main className="container directory">
          <div className="directory-heading">
            <h1>네트워크·AWS·DevOps 실습 문제집</h1>
            <p>미션을 골라 장비를 연결하거나 운영 설정을 완성하세요.</p>
          </div>
          <div className="list-toolbar">
            <div className="filters" role="group" aria-label="해결 상태">
              {filters.map(({ value, label }) => (
                <button key={value} aria-pressed={filter === value} onClick={() => { setFilter(value); setPage(1); }}>{label}</button>
              ))}
            </div>
            <label className="search-box">
              <Search size={16} aria-hidden="true" />
              <input type="search" aria-label="문제 검색" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="번호, 제목, 분류, 유형 검색" />
            </label>
          </div>
          <div className="table-wrap">
            <table className="problem-table" aria-label="네트워크 실습 문제 목록">
              <thead><tr><th scope="col">번호</th><th scope="col">제목</th><th scope="col">분류</th><th scope="col">난이도</th><th scope="col">상태</th></tr></thead>
              <tbody>
                {pageMissions.map((m) => {
                  const done = completed.includes(m.id);
                  return (
                    <tr key={m.id}>
                      <td>{m.id}</td>
                      <th scope="row"><a href={`#problem-${m.id}`}>{m.title}</a></th>
                      <td>{m.category}</td>
                      <td><span className={`level level-${m.level}`}>{m.level}</span></td>
                      <td>{done ? <span className="solved"><CheckCircle2 size={14} aria-hidden="true" /> 해결</span> : <span className="unsolved">미해결</span>}</td>
                    </tr>
                  );
                })}
                {pageMissions.length === 0 && <tr><td colSpan={5} className="empty-list">{query.trim() ? '검색 결과가 없습니다.' : '이 상태에 해당하는 문제가 없습니다.'}</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="list-footer">
            <span role="status">총 {visibleMissions.length}문제</span>
            {pageCount > 1 && <nav className="pagination" aria-label="문제 목록 페이지">
              <button aria-label="이전 페이지" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={16} /></button>
              {Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => (
                <button key={number} aria-label={`${number}페이지`} aria-current={currentPage === number ? 'page' : undefined} onClick={() => setPage(number)}>{number}</button>
              ))}
              <button aria-label="다음 페이지" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}><ChevronRight size={16} /></button>
            </nav>}
          </div>
        </main>
      ) : (
        <main className="container practice">
          {timedRun && (
            <div className="attack-bar">
              <span role="status"><strong>타임어택</strong> {timedRun.solved + 1} / {TIME_ATTACK_SIZE}번째 문제</span>
              <div className="attack-controls">
                <span className="attack-clock"><Timer size={16} aria-hidden="true" /><AttackClock startedAt={timedRun.startedAt} /></span>
                <button className="secondary" onClick={endTimedRun}>도전 종료</button>
              </div>
            </div>
          )}
          <section className="problem-doc">
            <div className="doc-title-row">
              <h1><span className="doc-id">{mission.id}번</span> {mission.title}</h1>
              <div className="doc-meta">
                <span>난이도 {mission.level}</span>
                {!mission.aws && !mission.settings && !mission.exercise && <span>예산 ${mission.budget}</span>}
                <span>분류 {mission.category}</span>
              </div>
            </div>
            <div className={mission.available.length ? 'doc-cols' : 'doc-cols doc-cols-compact'}>
              <div className="doc-block">
                <h2>문제</h2>
                <p>{mission.description}</p>
              </div>
              <div className="doc-block">
                <h2>조건</h2>
                <ul>{mission.goals.map((g) => <li key={g}>{g}</li>)}</ul>
              </div>
              {mission.available.length > 0 && <div className="doc-block">
                <h2>{mission.aws ? '사용 가능 서비스' : '사용 가능 장비'}</h2>
                <div className="chips">{mission.available.map((a) => <span key={a} className="chip">{catalog.find((c) => c.type === a)?.label}</span>)}</div>
              </div>}
            </div>
            {mission.evidence && (
              <details key={missionId} className="mission-evidence" open={mission.settings ? true : undefined}>
                <summary>현장 기록</summary>
                <ul>{mission.evidence.map((item) => <li key={item}>{item}</li>)}</ul>
              </details>
            )}
          </section>

          <div className={hasCanvas ? 'workspace' : 'workspace configuration-workspace'}>
            {hasCanvas && <section className="editor">
              <div className="canvas-toolbar">
                <h2>{mission.aws ? 'AWS 아키텍처' : '네트워크 구성'}</h2>
                <div className="canvas-tools">
                  <span><Cable size={15} /> 연결 {edges.length}</span>
                  <span><Cpu size={15} /> {mission.aws ? '노드' : '장비'} {devices.length}</span>
                  {!mission.aws && !mission.settings && <span className={budget > mission.budget ? 'over' : ''}>예산 ${budget} / ${mission.budget}</span>}
                  <button onClick={reset}><RotateCcw size={14} /> 초기화</button>
                </div>
              </div>

              <div className="canvas-body">
                {mission.available.length > 0 && <div className="palette-bar">
                  {catalog.filter((x) => mission.available.includes(x.type)).map((x) => {
                    const Icon = x.icon;
                    return (
                      <button key={x.type} className="palette-item" draggable onDragStart={(e) => e.dataTransfer.setData('type', x.type)} onClick={() => onPaletteClick(x.type)}>
                        <span className={`palette-icon ${x.tint}`}><Icon size={16} /></span>
                        <span className="palette-copy"><b>{x.label}</b><small>{mission.aws ? x.hint : `$${x.price}`}</small></span>
                      </button>
                    );
                  })}
                  <div className="palette-help">{mission.aws
                    ? '서비스를 배치한 뒤 출발 노드의 오른쪽 포트를 도착 노드의 왼쪽 포트에 연결하세요.'
                    : '장비를 클릭하거나 캔버스로 드래그하세요. 노드를 드래그해 위치를 옮기고, 포트를 연결하세요.'}</div>
                </div>}
                <div className="flow-area" ref={canvasRef} onDrop={onDrop} onDragOver={(e) => e.preventDefault()}>
                  <ReactFlow
                    key={missionId}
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
                    fitView={!mission.aws}
                    defaultViewport={mission.aws ? { x: 0, y: 0, zoom: 0.85 } : undefined}
                    deleteKeyCode={['Backspace', 'Delete']}
                    proOptions={{ hideAttribution: true }}
                  >
                    <Background color="#cfd8df" gap={24} size={1} />
                    <Controls />
                  </ReactFlow>
                </div>
              </div>
            </section>}

            <aside className="right-panel">
              {!mission.settings && !mission.exercise && <>
              <div className="panel-heading"><span>{mission.aws ? '서비스 설정' : '장비 설정'}</span><small>{selectedDevice ? selectedDevice.name : '선택 안 됨'}</small></div>
              {selectedDevice ? (
                <div className="inspector">
                  <div className="inspector-device">
                    <div className={`node-icon ${selectedMeta?.tint ?? 'cyan'}`}>{selectedMeta ? <selectedMeta.icon size={18} /> : <Cpu size={18} />}</div>
                    <div><b>{selectedDevice.name}</b><small>{selectedMeta?.label}</small></div>
                  </div>
                  {['aws-ec2', 'aws-efs-target'].includes(selectedDevice.type) ? (
                    <label>서브넷
                      <select value={selectedDevice.placement ?? ''} onChange={(event) => updateDevice({
                        placement: (event.target.value || undefined) as AwsPlacement | undefined,
                      })}>
                        <option value="">선택하세요</option>
                        {Object.entries(awsPlacements).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </label>
                  ) : mission.aws ? (
                    <p className="inspector-note">{selectedMeta?.hint}</p>
                  ) : isEnd(selectedDevice.type) ? (
                    <>
                      <label>IP 주소<input value={selectedDevice.ip} onChange={(e) => updateDevice({ ip: e.target.value })} placeholder="예: 192.168.1.10" /></label>
                      <label>서브넷 마스크<input value={selectedDevice.mask} onChange={(e) => updateDevice({ mask: e.target.value })} placeholder="255.255.255.0" /></label>
                      <label>기본 게이트웨이<input value={selectedDevice.gateway} onChange={(e) => updateDevice({ gateway: e.target.value })} placeholder="예: 192.168.1.1" /></label>
                      <label>DNS 서버<input value={selectedDevice.dns} onChange={(e) => updateDevice({ dns: e.target.value })} placeholder="예: 10.0.0.53" /></label>
                    </>
                  ) : (
                    <p className="inspector-note">{labelOf(selectedDevice.type)}은(는) 네트워크 연결 장비입니다. 이 실습에서는 IP를 직접 설정하지 않습니다.</p>
                  )}
                  <div className="inspector-actions">
                    <button className="delete-button" onClick={deleteSelected}>{mission.aws ? '서비스 삭제' : '장비 삭제'}</button>
                  </div>
                </div>
              ) : (
                <div className="empty-inspector">{mission.aws ? '캔버스에서 서비스를 선택하세요.' : '캔버스에서 장비를 선택하면 설정을 편집할 수 있습니다.'}</div>
              )}

              </>}
              {mission.exercise && <ExercisePanel exercise={mission.exercise} answer={exerciseAnswer} onChange={setExerciseAnswer} disabled={running} />}
              {mission.settings && (
                <fieldset className="operational-settings" disabled={running}>
                  <legend>운영 설정</legend>
                  <div className="operational-fields">
                    {mission.settings.map(({ label, options }) => {
                      const value = configuration[label] ?? '';
                      const onChange = (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
                        const next = event.target.value;
                        setConfiguration((previous) => ({ ...previous, [label]: next }));
                      };
                      return (
                        <label key={label}>
                          {label}
                          {options ? (
                            <select value={value} onChange={onChange}>
                              <option value="">선택하세요</option>
                              {options.map((option) => <option key={option}>{option}</option>)}
                            </select>
                          ) : <input inputMode="numeric" value={value} onChange={onChange} />}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              )}
              {mission.settings && mission.aws && hasCanvas && selectedDevice && (
                <div className="inspector-actions">
                  <button className="delete-button" onClick={deleteSelected}>{selectedDevice.name} 삭제</button>
                </div>
              )}
              <div className="submit-box">
                <div className="panel-heading"><span>제출</span><small>시뮬레이션 채점</small></div>
                {!mission.exercise && <p className="submit-copy">{mission.settings
                  ? (hasCanvas ? '운영 설정과 캔버스 연결을 검사합니다.' : '운영 설정을 검사합니다.')
                  : mission.aws ? '배치 위치와 연결 방향을 검사합니다.' : '구성이 끝나면 제출하세요. 서버는 연결, 주소, 예산 조건을 검사합니다.'}</p>}
                <div className="submit-actions">
                  <button className="simulate" onClick={simulate} disabled={running}><Play size={15} fill="currentColor" />{running ? '채점 중...' : '제출 / 채점'}</button>
                  {mission.exercise && <button className="secondary" onClick={reset} disabled={running}><RotateCcw size={14} /> 초기화</button>}
                  {nextMission && <a className="secondary" href={`#problem-${nextMission.id}`}>다음 문제 <ChevronRight size={14} /></a>}
                </div>
                {notice && <div className={`result ${notice.startsWith('정답') ? 'good' : 'bad'}`}>{notice.startsWith('정답') ? <CheckCircle2 size={15} /> : <XCircle size={15} />}<span>{notice}</span></div>}
              </div>
            </aside>
          </div>

          <section className="bottom-console">
            <div className="console-head">
              <h2>채점 로그</h2>
              <button onClick={() => setLogs([`${now()}  로그를 지웠습니다.`])}>지우기</button>
            </div>
            <div className="console-lines" role="log" aria-label="채점 로그">
              {logs.map((l, i) => {
                const time = l.slice(0, 8);
                const rest = l.slice(10);
                return <div key={`${i}-${l.slice(0, 24)}`} className={l.includes('정답') ? 'success' : l.includes('오답') || l.includes('이유:') ? 'error' : ''}><span>{time}</span>{rest}</div>;
              })}
            </div>
          </section>
        </main>
      )}
      <footer className="site-footer"><div className="container">NetOps <span>네트워크 실습실</span></div></footer>
    </div>
  );
}
