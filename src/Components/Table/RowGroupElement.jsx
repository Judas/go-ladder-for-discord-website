export default function RowGroupElement({children, className, ...rest}) {
    return <div role={'rowgroup'} className={className} {...rest}>{children}</div>;
}
