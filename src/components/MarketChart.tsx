/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid 
} from 'recharts';
import { useTheme } from '../context/ThemeContext';

interface MarketChartProps {
  data: number[];
  color?: string;
  height?: number;
}

export default function MarketChart({ data, color = "#2997ff", height = 200 }: MarketChartProps) {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const chartData = data.map((val, i) => ({
    time: i,
    price: val
  }));

  const min = Math.min(...data);
  const max = Math.max(...data);
  const padding = (max - min) * 0.1;

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData}>
          <defs>
            <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.3}/>
              <stop offset="95%" stopColor={color} stopOpacity={0}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isLight ? "#e5e5ea" : "#222224"} />
          <XAxis dataKey="time" hide />
          <YAxis 
            domain={[min - padding, max + padding]} 
            hide 
          />
          <Tooltip 
            content={({ active, payload }) => {
              if (active && payload && payload.length) {
                return (
                  <div className={`p-2 rounded-xl shadow-xl text-xs font-mono border ${
                    isLight 
                      ? 'bg-white border-slate-200 text-[#1d1d1f]' 
                      : 'bg-[#1e1e20] border-[#333336] text-white'
                  }`}>
                    <p className="font-semibold">${payload[0].value}</p>
                  </div>
                );
              }
              return null;
            }}
          />
          <Area 
            type="monotone" 
            dataKey="price" 
            stroke={color} 
            fillOpacity={1} 
            fill="url(#colorPrice)" 
            strokeWidth={2}
            animationDuration={1000}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
