// Кейбір браузерлерде қазақша ай атаулары жоқ, сондықтан Intl қолданылмайды.
const MONTHS = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан']
export const formatDay = (time: number) => {
  const d = new Date(time)
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`
}
export const formatDate = (time: number) => {
  const d = new Date(time)
  return `${formatDay(time)}, ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
}
