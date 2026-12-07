import './Pagination.css';
interface Props {page:number;totalPages:number;pageSize:number;totalRecords:number;disabled?:boolean;onPageChange:(page:number)=>void;onSizeChange:(size:number)=>void}
export default function Pagination({page,totalPages,pageSize,totalRecords,disabled,onPageChange,onSizeChange}:Props) {
 return <nav className="school-pagination" aria-label="Pagination"><span>{totalRecords ? (page-1)*pageSize+1 : 0}–{Math.min(page*pageSize,totalRecords)} of {totalRecords} records</span><label>Rows per page <select value={pageSize} disabled={disabled} onChange={e=>onSizeChange(Number(e.target.value))}>{[5,10,25,50,100].map(size=><option key={size}>{size}</option>)}</select></label><button type="button" disabled={disabled||page<=1} onClick={()=>onPageChange(page-1)}>Previous</button><span>Page {totalRecords ? page : 0} of {totalRecords ? totalPages : 0}</span><button type="button" disabled={disabled||page>=totalPages} onClick={()=>onPageChange(page+1)}>Next</button></nav>;
}
