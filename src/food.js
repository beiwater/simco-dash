const foodBase = {
  117: { name: "牛奶", type: 2 },
  119: { name: "咖啡", type: 2 },
  121: { name: "面包", type: 2 },
  134: { name: "黄油", type: 2 },
  122: { name: "芝士", type: 2 },
  123: { name: "苹果派", type: 2 },
  129: { name: "汉堡包", type: 3 },
  130: { name: "千层面", type: 3 },
  131: { name: "肉丸", type: 3 },
  142: { name: "沙拉", type: 3 },
  143: { name: "咖喱角", type: 3 },
  149: { name: "南瓜汤", type: 3 },
  132: { name: "鸡尾酒", type: 4 },
  124: { name: "橙汁", type: 4 },
  125: { name: "苹果汁", type: 4 },
  126: { name: "姜汁啤酒", type: 4 },
};

const baseDemand = {
  117: 288,
  119: 96.312,
  121: 24.89,
  134: 92.6,
  122: 38.196,
  123: 16.667,
  129: 3.608,
  130: 4.073,
  131: 3.505,
  142: 9.402,
  143: 10.093,
  149: 10,
  132: 4.04,
  124: 144,
  125: 128.955,
  126: 113.984,
};

const rateBySize = { 1: 2.1, 2: 1, 3: 0.7, 4: 0.55, 5: 0.55, 6: 0.55 };

export function foodLabel(kind) {
  const food = foodBase[kind];
  return food ? `${food.name} #${kind}` : `资源 #${kind}`;
}

export function demandLabel(kind, size) {
  const demand = baseDemand[kind];
  if (demand == null) return "";
  const rate = rateBySize[size] || 1;
  return `基础 ${formatAmount(demand)} · 估算 ${formatAmount(demand * rate)}`;
}

function formatAmount(value) {
  return Number(value.toFixed(3)).toLocaleString();
}
