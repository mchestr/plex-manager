import {
  columnVisibilityFeature,
  type ColumnDef as TableColumnDef,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
  type RowData,
} from "@tanstack/react-table"

export const features = tableFeatures({ columnVisibilityFeature, rowPaginationFeature, rowSelectionFeature, rowSortingFeature })
export type DataTableFeatures = typeof features
export type ColumnDef<T extends RowData> = TableColumnDef<DataTableFeatures, T>
