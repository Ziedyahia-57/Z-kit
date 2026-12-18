import { Button, Chart } from 'z-kit';
import 'z-kit/styles.css';

const data = [4, 7, 11, 9, 14, 11, 17];



function App() {
    return (
        <div style={{ padding: '40px' }}>
            <h1>Z-kit Test</h1>
            <div style={{ width: '100%', height: 250 }}>
                <Chart
                    chartType="line"
                    data={data}
                />
            </div>

            <Button>
                Test Button
            </Button>
        </div>
    );
}

export default App;