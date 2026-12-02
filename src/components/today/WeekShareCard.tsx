import React, { useState } from 'react';
import { Box } from '@mui/material';
import { Project } from '../../types';
import { useLanguage } from '../../contexts/LanguageContext';
import { WeekShares } from '../../utils/analytics';
import { projectColorManager } from '../../utils/colorUtils';
import { GraphiteCard } from '../ui/graphite/GraphiteCard';
import { WeekShareDonut } from './WeekShareDonut';

const fmt = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
const percent = (share: number) => `${Math.round(share * 100)}%`;

/** 今週どのプロジェクトにどれだけ時間を使ったかを、割合で一目で見せる */
export const WeekShareCard: React.FC<{
  week: WeekShares;
  projects: Project[];
}> = ({ week, projects }) => {
  const { t } = useLanguage();
  const [hoverId, setHoverId] = useState<string | null>(null);
  const projectOf = (id: string) => projects.find((p) => p.id === id);
  const focus = week.rows.find((r) => r.projectId === hoverId);
  const isTracking = (id: string) =>
    (projectOf(id)?.monthlyCapacity ?? 0) === 0;

  return (
    <GraphiteCard sx={{ height: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'baseline' }}>
        <Box
          component="h2"
          sx={{ m: 0, fontSize: 12, fontWeight: 400, color: 'text.secondary' }}
        >
          {t('today.week.title')}
        </Box>
        <Box sx={{ ml: 'auto', fontSize: 12, color: 'text.disabled' }}>
          {`${fmt(week.start)} – ${fmt(week.end)}`}
        </Box>
      </Box>

      {week.rows.length === 0 ? (
        <Box sx={{ mt: 2, fontSize: 13, color: 'text.secondary' }}>
          {t('today.week.empty')}
        </Box>
      ) : (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, mt: 2 }}>
          <WeekShareDonut
            rows={week.rows}
            hoverId={hoverId}
            onHover={setHoverId}
            label={t('today.week.title')}
            center={
              focus
                ? {
                    caption: projectOf(focus.projectId)?.name,
                    value: percent(focus.share),
                    unit: `${focus.hours}h`,
                  }
                : { value: String(week.totalHours), unit: 'h' }
            }
          />

          <Box
            sx={{
              flex: 1,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 1.1,
              fontSize: 13,
            }}
          >
            {week.rows.map((r) => (
              <Box
                key={r.projectId}
                data-testid="week-share-row"
                onMouseEnter={() => setHoverId(r.projectId)}
                onMouseLeave={() => setHoverId(null)}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.25,
                  color: isTracking(r.projectId)
                    ? 'text.secondary'
                    : 'text.primary',
                  opacity: hoverId && hoverId !== r.projectId ? 0.5 : 1,
                  transition: 'opacity .15s',
                }}
              >
                <Box
                  aria-hidden
                  sx={{
                    width: 8,
                    height: 8,
                    flex: 'none',
                    borderRadius: '3px',
                    bgcolor: projectColorManager.getColorById(r.projectId),
                  }}
                />
                <Box
                  component="span"
                  sx={{
                    flex: 1,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {projectOf(r.projectId)?.name}
                </Box>
                <Box
                  component="span"
                  sx={(theme) => ({
                    fontFamily: theme.custom.tokens.numberFont,
                    fontWeight: 500,
                  })}
                >
                  {percent(r.share)}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </GraphiteCard>
  );
};
