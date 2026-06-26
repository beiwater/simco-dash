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

export function foodLabel(kind) {
  const food = foodBase[kind];
  return food ? `${food.name} #${kind}` : `资源 #${kind}`;
}

export function foodName(kind) {
  return foodBase[kind]?.name ?? null;
}
