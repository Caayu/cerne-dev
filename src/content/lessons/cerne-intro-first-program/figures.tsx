import { Arrow, Box, Diagram } from '@/ui/diagram';
export function ValueFigure() {
  return <Diagram width={600} height={125} label="A vida começa em 100, uma subtração de 25 produz 75.">
    <Box x={12} y={30} w={160} h={60} title="health = 100" tone="info" mono />
    <Arrow from={[172, 60]} to={[425, 60]} label="subtrair 25" />
    <Box x={425} y={30} w={160} h={60} title="health = 75" tone="ok" mono />
  </Diagram>;
}
