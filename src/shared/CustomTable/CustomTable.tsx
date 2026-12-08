import * as React from 'react';
import { Box, Checkbox, Sheet, Table } from '@mui/joy';
import { CustomTableColumn, CustomTableProps, SortOrder, TableRowSelection } from './types';
import { getRowKey, getFilteredColumns, calculatePaginationInfo, createSelectionHandlers } from './utils';
import { EnhancedTableHead } from './TableHead';
import { EnhancedTableToolbar } from './TableToolbar';
import { TablePaginationComponent } from './TablePagination';
import { SkeletonRow } from './skeleton';

const CustomTable = <T extends Record<string, any> = any>({
  columns,
  dataSource,
  rowKey = 'id',
  loading = false,
  pagination = {
    current: 1,
    pageSize: 10,
    showSizeChanger: true,
    pageSizeOptions: [10, 20, 30, 50, 100]
  },
  rowSelection,
  toolbar,
  size = 'md',
  bordered = true,
  onRow,
  className,
  style,
  onSortChange,
  ...props
}: CustomTableProps<T>) => {
  const [order, setOrder] = React.useState<SortOrder | null>(null);
  const [orderBy, setOrderBy] = React.useState<string>('');
  const [selected, setSelected] = React.useState<React.Key[]>([]);
  const [visibleColumns, setVisibleColumns] = React.useState<string[]>(() =>
    columns.filter(col => !col.hidden).map(col => col.key)
  );

  const getRowKeyFn = React.useCallback((record: T, index: number) => getRowKey(record, index, rowKey), [rowKey]);

  const filteredColumns = React.useMemo(() => {
    const filtered = getFilteredColumns(columns, visibleColumns);
    // Apply smart defaults to columns
    return filtered.map((column, index) => ({
      ...column,
      // Auto-set width for actions column if not specified
      width: column.key === 'actions' && !column.width ? 140 : column.width,
      // Auto-center align actions column if not specified
      align: column.key === 'actions' && !column.align ? 'center' : column.align,
      // Auto-enable ellipsis for long text columns if not specified
      ellipsis: column.ellipsis !== false && !column.render && column.key !== 'actions' ? true : column.ellipsis,
      // Add responsive priority (first and last columns are most important)
      priority: column.priority || (index === 0 || column.key === 'actions' ? 'high' : 'medium')
    }));
  }, [columns, visibleColumns]);

  const { handleSelectAllClick, handleClick } = React.useMemo(
    () => createSelectionHandlers(selected, setSelected, dataSource, rowSelection, getRowKeyFn),
    [selected, dataSource, rowSelection, getRowKeyFn]
  );

  const handleVisibilityChange = React.useCallback(
    (columnKey: string, visible: boolean) => {
      if (!loading) {
        setVisibleColumns(prev => (visible ? [...prev, columnKey] : prev.filter(key => key !== columnKey)));
      }
    },
    [loading]
  );

  const handleRequestSort = React.useCallback(
    (property: keyof T) => {
      if (loading) return;

      let newOrder: SortOrder | null = 'asc';

      if (orderBy === property) {
        if (order === 'asc') {
          newOrder = 'desc';
        } else if (order === 'desc') {
          newOrder = null;
        } else {
          newOrder = 'asc';
        }
      }

      setOrder(newOrder);
      setOrderBy(newOrder ? String(property) : '');
      onSortChange?.(String(property), newOrder);
    },
    [loading, orderBy, order, onSortChange]
  );

  const handleDelete = React.useCallback(() => {
    if (!loading) {
      toolbar?.onDelete?.(selected);
      setSelected([]);
    }
  }, [loading, toolbar, selected]);

  const handleRowClick = React.useCallback(
    (record: T, index: number) => (event: React.MouseEvent) => {
      if (rowSelection && !rowSelection.getCheckboxProps?.(record)?.disabled) {
        handleClick(record, index);
      }
      onRow?.(record, index)?.onClick?.(event);
    },
    [rowSelection, handleClick, onRow]
  );

  const currentPage = pagination !== false ? pagination.current || 1 : 1;
  const pageSize = pagination !== false ? pagination.pageSize || 10 : 10;
  const total = pagination !== false ? pagination.total || 0 : dataSource.length;
  const { from, to } = React.useMemo(
    () => calculatePaginationInfo(dataSource, currentPage, pageSize, total),
    [dataSource, currentPage, pageSize, total]
  );

  const skeletonRows = React.useMemo(
    () =>
      loading
        ? Array.from({ length: 7 }, (_, index) => (
            <SkeletonRow
              key={`skeleton-${index}`}
              columns={columns}
              visibleColumns={visibleColumns}
              rowSelection={!!rowSelection}
              size={size}
            />
          ))
        : [],
    [loading, columns, visibleColumns, rowSelection, size]
  );

  const tableRows = React.useMemo(() => {
    if (loading) return skeletonRows;

    return dataSource.map((row, index) => {
      const recordKey = getRowKeyFn(row, index);
      const isItemSelected = selected.includes(recordKey);
      const labelId = `enhanced-table-checkbox-${index}`;
      const checkboxProps = rowSelection?.getCheckboxProps?.(row) || {};
      const rowProps = onRow?.(row, index) || {};

      return (
        <tr
          key={recordKey}
          className={rowProps.className}
          onClick={handleRowClick(row, index)}
          onDoubleClick={rowProps.onDoubleClick}
          onContextMenu={rowProps.onContextMenu}
          role={rowSelection ? 'checkbox' : undefined}
          aria-checked={rowSelection ? isItemSelected : undefined}
          tabIndex={-1}
          style={{
            ...(rowProps.style || {}),
            ...(isItemSelected
              ? ({
                  '--TableCell-dataBackground': 'var(--TableCell-selectedBackground)',
                  '--TableCell-headBackground': 'var(--TableCell-selectedBackground)'
                } as React.CSSProperties)
              : {})
          }}
        >
          {rowSelection && (
            <td style={{ width: '40px', textAlign: 'center', padding: '12px 16px' }}>
              <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                <Checkbox
                  checked={isItemSelected}
                  disabled={checkboxProps.disabled}
                  slotProps={{
                    input: {
                      'aria-labelledby': labelId
                    }
                  }}
                  sx={{
                    '& .MuiCheckbox-checkbox': {
                      borderRadius: '4px'
                    }
                  }}
                />
              </Box>
            </td>
          )}

          {filteredColumns.map((column, colIndex) => {
            const value = (row as any)[column.dataIndex];
            const cellContent = column.render ? column.render(value, row, index) : value ?? '-';
            const CellComponent = colIndex === 0 && !rowSelection ? 'th' : 'td';

            // Auto-wrap actions in proper container
            const finalContent =
              column.key === 'actions' && column.render ? (
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    minWidth: '120px',
                    flexWrap: 'nowrap'
                  }}
                >
                  {column.render(value, row, index)}
                </Box>
              ) : (
                cellContent
              );

            return (
              <CellComponent
                key={column.key}
                {...(colIndex === 0 &&
                  !rowSelection && {
                    id: labelId,
                    scope: 'row'
                  })}
                style={{
                  textAlign: column.align || 'left',
                  width: column.width,
                  minWidth: column.width ? Math.min(column.width, 120) : undefined,
                  maxWidth: column.width,
                  ...(column.ellipsis && {
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }),
                  ...(column.key === 'actions' && {
                    whiteSpace: 'nowrap',
                    overflow: 'visible'
                  })
                }}
              >
                {finalContent}
              </CellComponent>
            );
          })}
        </tr>
      );
    });
  }, [loading, skeletonRows, dataSource, getRowKeyFn, selected, rowSelection, onRow, handleRowClick, filteredColumns]);

  const primaryColumn = React.useMemo(
    () => filteredColumns.find(col => col.key !== 'actions') || filteredColumns[0],
    [filteredColumns]
  );
  const actionsColumn = React.useMemo(
    () => filteredColumns.find(col => col.key === 'actions'),
    [filteredColumns]
  );
  const detailColumns = React.useMemo(
    () => filteredColumns.filter(col => col.key !== primaryColumn?.key && col.key !== 'actions'),
    [filteredColumns, primaryColumn]
  );
  const mobileEssentialColumns = React.useMemo(() => {
    const statusCol = detailColumns.find(col =>
      ['status', 'is_active'].includes(String(col.key || col.dataIndex || '').toLowerCase())
    );
    const others = detailColumns.filter(col => col !== statusCol).slice(0, statusCol ? 3 : 4);
    return statusCol ? [...others, statusCol] : others;
  }, [detailColumns]);

  return (
    <Sheet
      variant={bordered ? 'outlined' : 'plain'}
      sx={{
        width: '100%',
        borderRadius: 'sm',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: { xs: 'transparent', md: 'background.surface' },
        borderWidth: { xs: 0, md: bordered ? '1px' : 0 },
        ...style
      }}
      className={className}
    >
      {toolbar && (
        <EnhancedTableToolbar
          numSelected={selected.length}
          title={toolbar.title}
          actions={toolbar.actions}
          showFilter={toolbar.showFilter}
          showColumnFilter={toolbar.showColumnFilter}
          onDelete={selected.length > 0 ? handleDelete : undefined}
          columns={columns as CustomTableColumn[]}
          visibleColumns={visibleColumns}
          onVisibilityChange={handleVisibilityChange}
          loading={loading}
        />
      )}

      {/* Mobile Card List (Phone / WebView) */}
      <Box sx={{ display: { xs: 'block', md: 'none' } }}>
        {loading ? (
          <div className="space-y-2.5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={`mobile-skel-${idx}`}
                className="bg-white rounded-xl border border-slate-200/80 p-3.5 shadow-xs animate-pulse space-y-2.5"
              >
                <div className="flex justify-between items-center gap-2">
                  <div className="h-4 w-36 bg-slate-200 rounded" />
                  <div className="h-6 w-16 bg-slate-100 rounded" />
                </div>
                <div className="h-3 w-full bg-slate-100 rounded" />
                <div className="h-3 w-2/3 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : dataSource.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 py-10 px-4 text-center text-sm text-slate-400">
            No data found
          </div>
        ) : (
          <div className="space-y-2.5">
            {dataSource.map((row, index) => {
              const recordKey = getRowKeyFn(row, index);
              const isItemSelected = selected.includes(recordKey);
              const checkboxProps = rowSelection?.getCheckboxProps?.(row) || {};
              const rowProps = onRow?.(row, index) || {};
              const primaryVal = primaryColumn ? (row as any)[primaryColumn.dataIndex] : '';
              const primaryContent = primaryColumn
                ? primaryColumn.render
                  ? primaryColumn.render(primaryVal, row, index)
                  : primaryVal ?? '—'
                : '—';
              const actionsContent =
                actionsColumn && actionsColumn.render
                  ? actionsColumn.render((row as any)[actionsColumn.dataIndex], row, index)
                  : null;

              return (
                <div
                  key={recordKey}
                  onClick={handleRowClick(row, index)}
                  className={`rounded-2xl border p-3.5 shadow-xs transition-all active:scale-[0.99] ${
                    isItemSelected
                      ? 'bg-emerald-50/60 border-emerald-300'
                      : 'bg-white border-slate-200/90 hover:border-slate-300'
                  } ${rowProps.className || ''}`}
                >
                  {/* Card Header: Checkbox + Primary Field + Actions */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      {rowSelection && (
                        <div className="pt-0.5 shrink-0" onClick={e => e.stopPropagation()}>
                          <Checkbox
                            size="sm"
                            checked={isItemSelected}
                            disabled={checkboxProps.disabled}
                            onChange={() => handleClick(row, index)}
                          />
                        </div>
                      )}
                      <div className="min-w-0 flex-1 text-sm font-semibold text-slate-900 break-words">
                        {primaryContent}
                      </div>
                    </div>

                    {actionsContent && (
                      <div
                        className="shrink-0 flex items-center gap-0.5 -mr-1 -mt-1"
                        onClick={e => e.stopPropagation()}
                      >
                        {actionsContent}
                      </div>
                    )}
                  </div>

                  {/* Essential Details (Clean Ticket-Card Style) */}
                  {mobileEssentialColumns.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-slate-100 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      {mobileEssentialColumns.map(col => {
                        const val = (row as any)[col.dataIndex];
                        const content = col.render ? col.render(val, row, index) : val ?? '—';
                        return (
                          <div key={col.key} className="min-w-0 flex items-center gap-1.5 truncate">
                            <span className="text-slate-400 shrink-0 capitalize">
                              {String(col.title || '').toLowerCase()}:
                            </span>
                            <div className="text-slate-700 font-medium truncate">{content}</div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Box>

      {/* Desktop Table */}
      <Box
        sx={{
          display: { xs: 'none', md: 'block' },
          flex: 1,
          overflow: 'auto',
          maxHeight: '70vh',
          width: '100%'
        }}
      >
        <Table
          aria-labelledby="tableTitle"
          hoverRow={!loading}
          size={size}
          sx={{
            '--TableCell-headBackground': 'transparent',
            '--TableCell-selectedBackground': theme => theme.vars.palette.success.softBg,
            '--TableCell-paddingX': '8px',
            '--TableCell-paddingY': '6px',
            width: '100%',
            minWidth: 'max-content',
            tableLayout: 'auto',
            // Responsive adjustments
            '@media (max-width: 1200px)': {
              '--TableCell-paddingX': '6px',
              '--TableCell-paddingY': '5'
            },
            '@media (max-width: 768px)': {
              '--TableCell-paddingX': '5px',
              '--TableCell-paddingY': '3px',
              fontSize: '0.875rem'
            },
            '& thead': {
              position: 'sticky',
              top: 0,
              zIndex: 1,
              backgroundColor: 'var(--joy-palette-background-surface)'
            },
            '& th, & td': {
              padding: 'var(--TableCell-paddingY) var(--TableCell-paddingX)',
              whiteSpace: 'nowrap'
            },
            '& tbody tr': {
              '&:hover': {
                backgroundColor: 'var(--joy-palette-background-level1)'
              }
            },
            ...(rowSelection && {
              '& thead th:nth-child(1)': {
                width: '40px'
              }
            })
          }}
          {...props}
        >
          <EnhancedTableHead
            columns={columns as CustomTableColumn[]}
            visibleColumns={visibleColumns}
            numSelected={selected.length}
            order={order}
            orderBy={orderBy}
            onSelectAllClick={handleSelectAllClick}
            onRequestSort={handleRequestSort}
            rowCount={dataSource.length}
            rowSelection={rowSelection as TableRowSelection<unknown>}
            loading={loading}
          />

          <tbody>
            {!loading && dataSource.length === 0 ? (
              <tr>
                <td
                  colSpan={(rowSelection ? 1 : 0) + filteredColumns.length}
                  style={{
                    padding: '24px 16px',
                    textAlign: 'center',
                    color: '#888',
                    fontSize: '1rem',
                    height: '120px',
                    whiteSpace: 'nowrap', // stays visible even in horizontal scroll
                    position: 'sticky',
                    left: 0, // sticks left so it doesn't scroll away
                    background: 'var(--joy-palette-background-surface)',
                    zIndex: 2
                  }}
                >
                  No data found
                </td>
              </tr>
            ) : (
              tableRows
            )}
          </tbody>
        </Table>
      </Box>

      {pagination !== false && (
        <TablePaginationComponent
          pagination={pagination}
          currentPage={currentPage}
          pageSize={pageSize}
          total={total}
          from={from}
          to={to}
          loading={loading}
        />
      )}
    </Sheet>
  );
};

export default React.memo(CustomTable) as typeof CustomTable;
