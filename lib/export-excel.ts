export type ExcelColumn = {
  key: string
  label: string
  width?: number
}

export type ExcelSheet = {
  name: string
  columns: ExcelColumn[]
  rows: Record<string, any>[]
}

function escapeXml(val: any): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function safeSheetName(name: string, index: number): string {
  let n = (name || `Sheet${index + 1}`).replace(/[:\\/?*\[\]]/g, '_').trim()
  if (!n) n = `Sheet${index + 1}`
  if (n.length > 31) n = n.slice(0, 31)
  return n
}

function buildCell(val: any): string {
  if (val === null || val === undefined || val === '') {
    return `<Cell ss:StyleID="Cell"/>`
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    return `<Cell ss:StyleID="Cell"><Data ss:Type="Number">${val}</Data></Cell>`
  }
  if (typeof val === 'boolean') {
    return `<Cell ss:StyleID="Cell"><Data ss:Type="Boolean">${val ? 1 : 0}</Data></Cell>`
  }
  return `<Cell ss:StyleID="Cell"><Data ss:Type="String">${escapeXml(val)}</Data></Cell>`
}

function buildWorksheet(sheet: ExcelSheet, index: number): string {
  const sheetName = safeSheetName(sheet.name, index)

  const colsXml = sheet.columns
    .map((col, cIdx) => {
      const width = col.width || Math.max(90, Math.min(260, String(col.label || '').length * 18 + 40))
      return `<Column ss:Index="${cIdx + 1}" ss:AutoFitWidth="0" ss:Width="${width}"/>`
    })
    .join('')

  const headerXml = `<Row ss:StyleID="Header">${sheet.columns
    .map(col => `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(col.label)}</Data></Cell>`)
    .join('')}</Row>`

  const rowsXml = sheet.rows
    .map(row => {
      const cells = sheet.columns.map(col => buildCell(row[col.key])).join('')
      return `<Row>${cells}</Row>`
    })
    .join('')

  return `
  <Worksheet ss:Name="${escapeXml(sheetName)}">
    <Table ss:ExpandedColumnCount="${sheet.columns.length}" ss:ExpandedRowCount="${sheet.rows.length + 1}" x:FullColumns="1" x:FullRows="1">
      ${colsXml}
      ${headerXml}
      ${rowsXml}
    </Table>
    <WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">
      <FreezePanes/>
      <FrozenNoSplit/>
      <SplitHorizontal>1</SplitHorizontal>
      <TopRowBottomPane>1</TopRowBottomPane>
      <ActivePane>2</ActivePane>
    </WorksheetOptions>
  </Worksheet>`
}

export function exportWorkbookToExcel(filename: string, sheets: ExcelSheet[]) {
  if (typeof window === 'undefined') return

  const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Font ss:FontName="微软雅黑" x:Family="Swiss" ss:Size="10" ss:Color="#111827"/>
  </Style>
  <Style ss:ID="Header">
   <Alignment ss:Vertical="Center" ss:Horizontal="Center"/>
   <Font ss:FontName="微软雅黑" x:Family="Swiss" ss:Size="11" ss:Bold="1" ss:Color="#0F172A"/>
   <Interior ss:Color="#BAE6FD" ss:Pattern="Solid"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#38BDF8"/>
   </Borders>
  </Style>
  <Style ss:ID="Cell">
   <Alignment ss:Vertical="Center"/>
   <Font ss:FontName="微软雅黑" x:Family="Swiss" ss:Size="10" ss:Color="#111827"/>
  </Style>
 </Styles>
 ${sheets.map((s, i) => buildWorksheet(s, i)).join('')}
</Workbook>`

  const blob = new Blob([workbookXml], { type: 'application/vnd.ms-excel;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.xls') ? filename : `${filename}.xls`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}