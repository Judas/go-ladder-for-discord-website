export default function CellElement({children, colIndex, className, ...rest}) {
    return <div role={'gridcell'} aria-colindex={colIndex} className={className} {...rest}>{children}</div>;
}
