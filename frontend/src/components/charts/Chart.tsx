import { useEffect, useRef } from 'react'
import { init, use as register } from 'echarts/core'
import type { EChartsCoreOption, EChartsType } from 'echarts/core'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import { AriaComponent, GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

register([BarChart, LineChart, PieChart, AriaComponent, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer])

export function Chart({ option, label, onSelect }: { option: EChartsCoreOption; label: string; onSelect?: (index: number) => void }) {
  const element = useRef<HTMLDivElement>(null)
  const chart = useRef<EChartsType | null>(null)
  useEffect(() => {
    const node = element.current!
    const instance = init(node)
    chart.current = instance
    const observer = new ResizeObserver(() => instance.resize())
    observer.observe(node)
    return () => { observer.disconnect(); instance.dispose(); chart.current = null }
  }, [])
  useEffect(() => {
    chart.current?.setOption({
      color: ['#3482eb', '#0c9c92', '#8a76e1', '#dd9950'],
      textStyle: { color: '#8293ad', fontFamily: 'inherit' },
      aria: { enabled: true },
      tooltip: { trigger: 'axis', renderMode: 'richText', confine: true },
      ...option,
    }, true)
  }, [option])
  useEffect(() => {
    const instance = chart.current
    if (!onSelect || !instance) return
    const select = (params: { dataIndex?: number }) => {
      if (params.dataIndex !== undefined) onSelect(params.dataIndex)
    }
    instance.on('click', 'series', select)
    return () => { instance.off('click', select) }
  }, [onSelect])
  return <div ref={element} className="chart" role="img" aria-label={label} />
}
