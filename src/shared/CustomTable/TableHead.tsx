import * as React from 'react';
import { Box, Checkbox, Link, Skeleton, Typography } from '@mui/joy';
import { ArrowDownward as ArrowDownwardIcon } from '@mui/icons-material';
import { visuallyHidden } from '@mui/utils';
import { EnhancedTableHeadProps } from './types';
import { SELECTION_COL_WIDTH, getFilteredColumns, getStickyLeftMeta } from './utils';

export const EnhancedTableHead = React.memo(
  <T,>({
    columns,
    visibleColumns,
    onSelectAllClick,
    order,
    orderBy,
    numSelected,
    rowCount,
    onRequestSort,
    rowSelection,
    loading
  }: EnhancedTableHeadProps<T>) => {
    const filteredColumns = React.useMemo(() => getFilteredColumns(columns, visibleColumns), [columns, visibleColumns]);
    const stickyLeftMeta = React.useMemo(
      () => getStickyLeftMeta(filteredColumns, Boolean(rowSelection), SELECTION_COL_WIDTH),
      [filteredColumns, rowSelection]
    );

    const createSortHandler = React.useCallback(
      (property: keyof T) => () => {
        if (!loading) {
          onRequestSort(property);
        }
      },
      [loading, onRequestSort]
    );

    const renderHeaderCell = React.useCallback(
      (column: (typeof columns)[0]) => {
        const active = orderBy === column.dataIndex;
        const sortable = column.sortable !== false && !loading;

        if (loading) {
          return <Skeleton variant="rectangular" width="80%" height={16} sx={{ borderRadius: '4px' }} />;
        }

        if (!sortable) {
          return (
            <Typography
              level="body-sm"
              sx={{
                fontWeight: 600,
                fontSize: '0.75rem',
                letterSpacing: '0.015em',
                color: 'text.secondary',
                lineHeight: 1.35,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent:
                  column.align === 'center' ? 'center' : column.align === 'right' ? 'flex-end' : 'flex-start'
              }}
            >
              {column.title}
            </Typography>
          );
        }

        return (
          <Link
            underline="none"
            color="neutral"
            textColor={active ? 'primary.plainColor' : 'text.secondary'}
            component="button"
            onClick={createSortHandler(column.dataIndex)}
            startDecorator={
              column.align === 'right' ? (
                <ArrowDownwardIcon sx={{ fontSize: 14, opacity: active ? 1 : 0.35 }} />
              ) : null
            }
            endDecorator={
              column.align !== 'right' ? (
                <ArrowDownwardIcon sx={{ fontSize: 14, opacity: active ? 1 : 0.35 }} />
              ) : null
            }
            sx={{
              fontWeight: 600,
              fontSize: '0.75rem',
              letterSpacing: '0.015em',
              lineHeight: 1.35,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent:
                column.align === 'center' ? 'center' : column.align === 'right' ? 'flex-end' : 'flex-start',
              '& svg': {
                transition: '0.2s',
                transform: active && order === 'desc' ? 'rotate(0deg)' : 'rotate(180deg)'
              },
              '&:hover': { color: 'text.primary', '& svg': { opacity: 1 } }
            }}
          >
            {column.title}
            {active && (
              <Box component="span" sx={visuallyHidden}>
                {order === 'desc' ? 'sorted descending' : 'sorted ascending'}
              </Box>
            )}
          </Link>
        );
      },
      [loading, orderBy, order, createSortHandler]
    );

    return (
      <thead>
        <tr>
          {rowSelection && (
            <th
              style={{
                width: `${SELECTION_COL_WIDTH}px`,
                minWidth: `${SELECTION_COL_WIDTH}px`,
                maxWidth: `${SELECTION_COL_WIDTH}px`,
                textAlign: 'center',
                padding: '0 4px',
                verticalAlign: 'middle',
                position: 'sticky',
                top: 0,
                ...(stickyLeftMeta.hasStickyLeft && {
                  left: 0,
                  zIndex: 4
                }),
                ...(!stickyLeftMeta.hasStickyLeft && {
                  zIndex: 2
                }),
                backgroundColor: 'var(--TableCell-headBackground, var(--joy-palette-background-surface, #ffffff))'
              }}
            >
              {rowSelection.type !== 'radio' && !loading && (
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                  <Checkbox
                    indeterminate={numSelected > 0 && numSelected < rowCount}
                    checked={rowCount > 0 && numSelected === rowCount}
                    onChange={onSelectAllClick}
                    size="sm"
                    slotProps={{
                      input: {
                        'aria-label': 'select all rows'
                      }
                    }}
                    sx={{
                      '& .MuiCheckbox-checkbox': {
                        borderRadius: '4px'
                      }
                    }}
                  />
                </Box>
              )}
              {loading && (
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                  <Skeleton variant="rectangular" width={16} height={16} sx={{ borderRadius: '2px' }} />
                </Box>
              )}
            </th>
          )}
          {filteredColumns.map(column => {
            const isStickyRight = column.fixed === 'right' || column.key === 'actions';
            const isStickyLeft = !isStickyRight && column.fixed === 'left';
            const isLastStickyLeft = isStickyLeft && stickyLeftMeta.lastStickyLeftKey === column.key;
            const resolvedAlign = column.align || (column.key === 'actions' ? 'center' : 'left');
            const resolvedWidth = column.key === 'actions' && !column.width ? 104 : column.width;
            const hasFlexWidth = resolvedWidth === undefined && column.minWidth !== undefined;
            const headClass = isStickyRight
              ? 'sticky-col-right sticky-head-right'
              : isLastStickyLeft
                ? 'sticky-col-left sticky-head-left'
                : undefined;

            return (
              <th
                key={column.key}
                className={headClass}
                style={{
                  width: hasFlexWidth ? 'auto' : resolvedWidth,
                  minWidth: hasFlexWidth ? column.minWidth : resolvedWidth,
                  maxWidth: hasFlexWidth ? undefined : resolvedWidth,
                  textAlign: resolvedAlign,
                  verticalAlign: 'middle',
                  position: 'sticky',
                  top: 0,
                  ...(isStickyRight && {
                    right: 0,
                    zIndex: 4,
                    paddingLeft: '6px',
                    paddingRight: '6px'
                  }),
                  ...(isStickyLeft && {
                    left: stickyLeftMeta.offsets[column.key],
                    zIndex: 4
                  }),
                  ...(!isStickyRight &&
                    !isStickyLeft && {
                      zIndex: 2
                    }),
                  backgroundColor: 'var(--TableCell-headBackground, var(--joy-palette-background-surface, #ffffff))',
                  whiteSpace: 'nowrap'
                }}
                aria-sort={
                  orderBy === column.dataIndex && column.sortable !== false && !loading
                    ? ({ asc: 'ascending', desc: 'descending' } as const)[order!]
                    : undefined
                }
              >
                {renderHeaderCell({ ...column, align: resolvedAlign })}
              </th>
            );
          })}
        </tr>
      </thead>
    );
  }
);

EnhancedTableHead.displayName = 'EnhancedTableHead';
