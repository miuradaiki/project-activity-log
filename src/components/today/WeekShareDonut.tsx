import React from 'react';
import { Box, useTheme } from '@mui/material';
import { WeekProjectShare } from '../../utils/analytics';
import { projectColorManager } from '../../utils/colorUtils';

const SIZE = 132;
const STROKE = 18;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;
/** 区切りの間に空ける隙間（円周上の長さ） */
const GAP = 2;

interface WeekShareDonutProps {
  rows: WeekProjectShare[];
  hoverId: string | null;
  onHover: (projectId: string | null) => void;
  label: string;
  /** 中央に出す表示。caption は長いと省略する */
  center: { caption?: string; value: string; unit: string };
}

export const WeekShareDonut: React.FC<WeekShareDonutProps> = ({
  rows,
  hoverId,
  onHover,
  label,
  center,
}) => {
  const theme = useTheme();
  const mid = SIZE / 2;
  const gap = rows.length > 1 ? GAP : 0;
  const offsets = rows.reduce<number[]>(
    (acc, r, i) => [...acc, i === 0 ? 0 : acc[i - 1] + rows[i - 1].share * C],
    []
  );

  return (
    <Box sx={{ position: 'relative', width: SIZE, height: SIZE, flex: 'none' }}>
      <svg
        width={SIZE}
        height={SIZE}
        role="img"
        aria-label={label}
        style={{ display: 'block', overflow: 'visible' }}
      >
        {rows.map((r, i) => (
          <circle
            key={r.projectId}
            data-testid="week-share-segment"
            cx={mid}
            cy={mid}
            r={R}
            fill="none"
            stroke={projectColorManager.getColorById(r.projectId)}
            strokeWidth={hoverId === r.projectId ? STROKE + 4 : STROKE}
            strokeDasharray={`${Math.max(0.5, r.share * C - gap)} ${C}`}
            strokeDashoffset={-offsets[i]}
            transform={`rotate(-90 ${mid} ${mid})`}
            opacity={hoverId && hoverId !== r.projectId ? 0.35 : 1}
            onMouseEnter={() => onHover(r.projectId)}
            onMouseLeave={() => onHover(null)}
            style={{ transition: 'opacity .15s, stroke-width .15s' }}
          />
        ))}
        <g data-testid="week-share-center" textAnchor="middle">
          {center.caption && (
            <text
              x={mid}
              y={mid - 18}
              fontSize={10.5}
              fill={theme.palette.text.secondary}
            >
              {center.caption.length > 8
                ? `${center.caption.slice(0, 7)}…`
                : center.caption}
            </text>
          )}
          <text
            x={mid}
            y={mid + 7}
            fontSize={22}
            fontWeight={500}
            fontFamily={theme.custom.tokens.numberFont}
            fill={theme.palette.text.primary}
          >
            {center.value}
          </text>
          <text
            x={mid}
            y={mid + 23}
            fontSize={10.5}
            fill={theme.palette.text.secondary}
          >
            {center.unit}
          </text>
        </g>
      </svg>
    </Box>
  );
};
