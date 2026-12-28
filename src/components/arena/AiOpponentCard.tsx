import { FighterColumn, type FighterProps } from './PlayerCard'

/** Оң жақ: цифрлық ақын. Ойланғанда бейнесі толқып, жарығы соғады. */
export const AiOpponentCard = (props: Omit<FighterProps, 'name'> & { thinking: boolean; speaking: boolean }) => (
  <FighterColumn kind="ai" name="AI АҚЫН" {...props} />
)
