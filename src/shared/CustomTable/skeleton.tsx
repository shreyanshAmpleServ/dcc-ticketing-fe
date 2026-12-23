import * as React from 'react';
import { Box, Skeleton } from '@mui/joy';
import { SkeletonRowProps } from './types';
import { SELECTION_COL_WIDTH, getSkeletonHeight, getSkeletonWidth, getStickyLeftMeta } from './utils';

export const SkeletonRow = React.memo<SkeletonRowProps>(({ columns, visibleColumns, rowSelection, size = 'md' }) => {
  const filteredColumns = React.useMemo(
    () => columns.filter(column => visibleColumns.includes(column.key)),
    [columns, visibleColumns]
  );
  const stickyLeftMeta = React.useMemo(
    () => getStickyLeftMeta(filteredColumns, Boolean(rowSelection), SELECTION_COL_WIDTH),
    [filteredColumns, rowSelection]
  );

  const skeletonHeight = React.useMemo(() => getSkeletonHeight(size), [size]);

  return (
    <tr>
      {rowSelection && (
        <td
          style={{
            width: `${SELECTION_COL_WIDTH}px`,
            minWidth: `${SELECTION_COL_WIDTH}px`,
            maxWidth: `${SELECTION_COL_WIDTH}px`,
            textAlign: 'center',
            padding: '0 4px',
            ...(stickyLeftMeta.hasStickyLeft && {
              position: 'sticky',
              left: 0,
              zIndex: 2,
              backgroundColor: 'var(--TableCell-dataBackground, var(--joy-palette-background-surface, #ffffff))'
            })
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
            <Skeleton variant="rectangular" width={16} height={16} sx={{ borderRadius: '4px' }} />
          </Box>
        </td>
      )}
      {filteredColumns.map(column => {
        const isStickyRight = column.fixed === 'right' || column.key === 'actions';
        const isStickyLeft = !isStickyRight && column.fixed === 'left';
        const isLastStickyLeft = isStickyLeft && stickyLeftMeta.lastStickyLeftKey === column.key;
        const resolvedAlign = column.align || (column.key === 'actions' ? 'center' : 'left');
        const resolvedWidth = column.key === 'actions' && !column.width ? 104 : column.width;
        const hasFlexWidth = resolvedWidth === undefined && column.minWidth !== undefined;
        return (
          <td
            key={column.key}
            className={isStickyRight ? 'sticky-col-right' : isLastStickyLeft ? 'sticky-col-left' : undefined}
            style={{
              textAlign: resolvedAlign,
              width: hasFlexWidth ? 'auto' : resolvedWidth,
              minWidth: hasFlexWidth ? column.minWidth : resolvedWidth,
              maxWidth: hasFlexWidth ? undefined : resolvedWidth,
              verticalAlign: 'middle',
              ...(isStickyRight && {
                position: 'sticky',
                right: 0,
                zIndex: 2,
                paddingLeft: '6px',
                paddingRight: '6px',
                backgroundColor: 'var(--TableCell-dataBackground, var(--joy-palette-background-surface, #ffffff))'
              }),
              ...(isStickyLeft && {
                position: 'sticky',
                left: stickyLeftMeta.offsets[column.key],
                zIndex: 2,
                backgroundColor: 'var(--TableCell-dataBackground, var(--joy-palette-background-surface, #ffffff))'
              })
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: resolvedAlign === 'center' ? 'center' : resolvedAlign === 'right' ? 'flex-end' : 'flex-start',
                gap: 1
              }}
            >
              <Skeleton
                variant="rectangular"
                height={skeletonHeight}
                width={getSkeletonWidth(column)}
                sx={{ borderRadius: '4px' }}
              />
            </Box>
          </td>
        );
      })}
    </tr>
  );
});

SkeletonRow.displayName = 'SkeletonRow';

export const SkeletonToolbar = React.memo(() => (
  <Box
    sx={{
      display: 'flex',
      alignItems: 'center',
      py: 1,
      pl: { sm: 2 },
      pr: { xs: 1, sm: 1 },
      borderTopLeftRadius: 'var(--unstable_actionRadius)',
      borderTopRightRadius: 'var(--unstable_actionRadius)'
    }}
  >
    <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', gap: 2 }}>
      <Skeleton variant="rectangular" width={120} height={20} sx={{ borderRadius: '4px' }} />
    </Box>

    <Box sx={{ display: 'flex', gap: 1 }}>
      <Skeleton variant="rectangular" width={32} height={32} sx={{ borderRadius: '6px' }} />
      <Skeleton variant="rectangular" width={32} height={32} sx={{ borderRadius: '6px' }} />
    </Box>
  </Box>
));

SkeletonToolbar.displayName = 'SkeletonToolbar';

export const SkeletonPagination = React.memo(() => (
  <Box
    sx={{
      borderTop: '1px solid',
      borderColor: 'divider',
      borderRadius: 'sm',
      backgroundColor: 'background.surface'
    }}
  >
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        justifyContent: 'flex-end',
        p: 1
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Skeleton variant="rectangular" width={80} height={16} sx={{ borderRadius: '4px' }} />
        <Skeleton variant="rectangular" width={60} height={32} sx={{ borderRadius: '6px' }} />
      </Box>

      <Skeleton variant="rectangular" width={100} height={16} sx={{ borderRadius: '4px' }} />

      <Box sx={{ display: 'flex', gap: 1 }}>
        <Skeleton variant="rectangular" width={32} height={32} sx={{ borderRadius: '6px' }} />
        <Skeleton variant="rectangular" width={32} height={32} sx={{ borderRadius: '6px' }} />
      </Box>
    </Box>
  </Box>
));

SkeletonPagination.displayName = 'SkeletonPagination';
