"""Independent reference values for the RC Capital calculators.

Written separately from js/calc-engine.js on purpose: it uses Python's Decimal type at 50
significant digits and, wherever possible, simulates cash flows month by month instead of
using the closed-form formulas the engine uses. tests/run-tests.js compares the engine to
the numbers written here.

Run:  python tests/reference_calcs.py   (rewrites tests/reference-values.json)
"""
import json
from decimal import Decimal as D, getcontext
from pathlib import Path

getcontext().prec = 50
HERE = Path(__file__).parent


def f(x):
    """Decimal -> float for JSON (17 significant digits is enough for a 1e-9 relative check)."""
    return float(x)


# ---------- SIP: month-by-month simulation ----------
def sip(monthly, rate, years, timing):
    p, r = D(str(monthly)), D(str(rate)) / 12 / 100
    bal = D(0)
    for _ in range(years * 12):
        if timing == "begin":
            bal = (bal + p) * (1 + r)
        else:
            bal = bal * (1 + r) + p
    invested = p * years * 12
    return {"maturity": f(bal), "invested": f(invested), "gains": f(bal - invested)}


# ---------- Lumpsum: year-by-year growth ----------
def lumpsum(amount, rate, years):
    v = D(str(amount))
    for _ in range(years):
        v = v * (1 + D(str(rate)) / 100)
    return {"finalValue": f(v), "gains": f(v - D(str(amount)))}


# ---------- EMI: closed form, then an amortisation run to get total interest ----------
def emi(principal, rate, months):
    P, r, n = D(str(principal)), D(str(rate)) / 12 / 100, months
    pay = P / n if r == 0 else P * r * (1 + r) ** n / ((1 + r) ** n - 1)
    bal, interest = P, D(0)
    for _ in range(n):
        i = bal * r
        interest += i
        bal = bal + i - pay
    return {"emi": f(pay), "totalInterest": f(interest), "totalPayment": f(P + interest), "residual": f(bal)}


# ---------- Retirement: discount every single monthly withdrawal ----------
def retirement(age, retire, life, expense, infl, pre, post, savings):
    N, Y = retire - age, life - retire
    i = D(str(infl)) / 100
    r_pre, r_post = D(str(pre)) / 12 / 100, D(str(post)) / 12 / 100
    monthly_at_ret = D(str(expense)) * (1 + i) ** N
    corpus, month = D(0), 0
    for k in range(Y):
        w = monthly_at_ret * (1 + i) ** k
        for _ in range(12):
            corpus += w / (1 + r_post) ** month
            month += 1
    savings_fv = D(str(savings)) * (1 + r_pre) ** (N * 12)
    shortfall = max(D(0), corpus - savings_fv)
    # required start-of-month SIP: find P such that a simulated SIP of P reaches the shortfall
    unit = D(0)
    for _ in range(N * 12):
        unit = (unit + 1) * (1 + r_pre)
    sip = shortfall / unit if shortfall > 0 else D(0)
    return {
        "monthlyAtRetirement": f(monthly_at_ret), "annualAtRetirement": f(monthly_at_ret * 12),
        "corpus": f(corpus), "savingsAtRetirement": f(savings_fv), "shortfall": f(shortfall),
        "surplus": f(max(D(0), savings_fv - corpus)), "monthlyInvestment": f(sip),
    }


# ---------- Home loan: loan = price × (1 − down%), then the EMI reference ----------
def home_loan(price, down, rate, years):
    loan = D(str(price)) * (1 - D(str(down)) / 100)
    e = emi(loan, rate, years * 12)
    down_payment = D(str(price)) - loan
    return {"loan": f(loan), "downPayment": f(down_payment), "emi": e["emi"], "totalInterest": e["totalInterest"],
            "totalCost": f(down_payment + loan + D(repr(e["totalInterest"]))), "suggestedTakeHome": f(D(repr(e["emi"])) / D("0.4"))}


# ---------- Inflation ----------
def inflation(amount, rate, years):
    a, i = D(str(amount)), D(str(rate)) / 100
    fut = a * (1 + i) ** years
    return {"futureCost": f(fut), "extraCost": f(fut - a), "purchasingPower": f(a / (1 + i) ** years)}


# ---------- Goal ----------
def goal(cost, years, infl, savings, rate):
    fut = D(str(cost)) * (1 + D(str(infl)) / 100) ** years
    r = D(str(rate)) / 12 / 100
    sv = D(str(savings))
    unit = D(0)
    for _ in range(years * 12):
        sv = sv * (1 + r)
        unit = (unit + 1) * (1 + r)
    remaining = fut - sv
    sip = remaining / unit if remaining > 0 else D(0)
    return {"futureCost": f(fut), "savingsFV": f(sv), "remaining": f(max(D(0), remaining)),
            "surplus": f(max(D(0), -remaining)), "monthlySIP": f(sip)}


CASES = {
    "sip": [
        ("Spec default, start of month", dict(monthly=5000, annualRate=12, years=10, timing="begin")),
        ("Spec default, end of month", dict(monthly=5000, annualRate=12, years=10, timing="end")),
        ("Zero return", dict(monthly=5000, annualRate=0, years=10, timing="begin")),
        ("Minimum values", dict(monthly=500, annualRate=0, years=1, timing="end")),
        ("Maximum values", dict(monthly=1000000, annualRate=30, years=40, timing="begin")),
        ("Fractional return", dict(monthly=2500, annualRate=7.25, years=13, timing="begin")),
        ("Odd amount, fractional return, end of month", dict(monthly=123457, annualRate=11.11, years=7, timing="end")),
        ("Long period", dict(monthly=10000, annualRate=8.5, years=35, timing="begin")),
    ],
    "lumpsum": [
        ("Typical", dict(amount=100000, annualRate=12, years=10)),
        ("Zero return", dict(amount=250000, annualRate=0, years=15)),
        ("Minimum values", dict(amount=500, annualRate=0, years=1)),
        ("Maximum values (large amount)", dict(amount=1000000000, annualRate=30, years=40)),
        ("Fractional return", dict(amount=250000, annualRate=7.35, years=15)),
        ("Tiny return", dict(amount=100000, annualRate=0.01, years=1)),
    ],
    "emi": [
        ("Spec default: ₹10 lakh, 10%, 5 years", dict(principal=1000000, annualRate=10, months=60)),
        ("Zero interest", dict(principal=1000000, annualRate=0, months=60)),
        ("Minimum values", dict(principal=10000, annualRate=0, months=1)),
        ("One month at interest", dict(principal=10000, annualRate=12, months=1)),
        ("Maximum values", dict(principal=500000000, annualRate=40, months=360)),
        ("Home loan, fractional rate", dict(principal=2500000, annualRate=8.65, months=240)),
        ("Odd number of months", dict(principal=500000, annualRate=10.5, months=37)),
        ("Low rate, long tenure", dict(principal=10000, annualRate=0.5, months=360)),
    ],
    "retirement": [
        ("Typical", dict(currentAge=30, retireAge=60, lifeExpectancy=85, monthlyExpense=50000, inflation=6, preReturn=12, postReturn=7, existingSavings=0)),
        ("With existing savings, fractional rates", dict(currentAge=25, retireAge=60, lifeExpectancy=90, monthlyExpense=30000, inflation=5.5, preReturn=11, postReturn=7.5, existingSavings=500000)),
        ("Zero returns and zero inflation", dict(currentAge=40, retireAge=55, lifeExpectancy=80, monthlyExpense=20000, inflation=0, preReturn=0, postReturn=0, existingSavings=0)),
        ("Zero inflation, positive return", dict(currentAge=30, retireAge=60, lifeExpectancy=85, monthlyExpense=50000, inflation=0, preReturn=10, postReturn=6, existingSavings=0)),
        ("Return during retirement below inflation", dict(currentAge=35, retireAge=60, lifeExpectancy=85, monthlyExpense=40000, inflation=7, preReturn=10, postReturn=4, existingSavings=100000)),
        ("Savings already enough (surplus)", dict(currentAge=50, retireAge=58, lifeExpectancy=80, monthlyExpense=10000, inflation=4, preReturn=10, postReturn=6, existingSavings=50000000)),
        ("Minimum gap: one year to retire, one year retired", dict(currentAge=59, retireAge=60, lifeExpectancy=61, monthlyExpense=1000, inflation=6, preReturn=12, postReturn=7, existingSavings=0)),
        ("Maximum span", dict(currentAge=18, retireAge=80, lifeExpectancy=100, monthlyExpense=1000000, inflation=15, preReturn=20, postReturn=15, existingSavings=0)),
    ],
    "inflation": [
        ("Spec example: ₹1,00,000 at 6% for 10 years", dict(amount=100000, rate=6, years=10)),
        ("Zero inflation", dict(amount=100000, rate=0, years=10)),
        ("Minimum values", dict(amount=1, rate=0, years=1)),
        ("Maximum values", dict(amount=1000000000, rate=20, years=50)),
        ("Fractional rate", dict(amount=75000, rate=4.75, years=7)),
    ],
    "homeLoan": [
        ("Typical: ₹80 lakh home, 20% down, 8.5%, 20 years", dict(price=8000000, downPct=20, annualRate=8.5, years=20)),
        ("No down payment, zero interest", dict(price=1000000, downPct=0, annualRate=0, years=10)),
        ("Fractional rate and down payment", dict(price=4575000, downPct=17.5, annualRate=8.65, years=25)),
        ("Maximum loan", dict(price=500000000, downPct=0, annualRate=40, years=30)),
        ("Short loan, high down payment", dict(price=1200000, downPct=90, annualRate=9, years=1)),
    ],
    "goal": [
        ("Typical: house down payment", dict(cost=2000000, years=10, inflation=6, savings=200000, annualRate=12)),
        ("Savings exceed goal (surplus)", dict(cost=500000, years=5, inflation=6, savings=1000000, annualRate=10)),
        ("Zero return and zero inflation", dict(cost=100000, years=5, inflation=0, savings=0, annualRate=0)),
        ("Zero return, some savings", dict(cost=300000, years=3, inflation=5, savings=50000, annualRate=0)),
        ("Fractional rates", dict(cost=1500000, years=8, inflation=6.5, savings=100000, annualRate=11.25)),
        ("Maximum values", dict(cost=1000000000, years=40, inflation=15, savings=0, annualRate=20)),
        ("Minimum values", dict(cost=1000, years=1, inflation=0, savings=0, annualRate=0)),
    ],
}

FUNCS = {
    "sip": lambda c: sip(c["monthly"], c["annualRate"], c["years"], c["timing"]),
    "lumpsum": lambda c: lumpsum(c["amount"], c["annualRate"], c["years"]),
    "emi": lambda c: emi(c["principal"], c["annualRate"], c["months"]),
    "retirement": lambda c: retirement(c["currentAge"], c["retireAge"], c["lifeExpectancy"], c["monthlyExpense"],
                                       c["inflation"], c["preReturn"], c["postReturn"], c["existingSavings"]),
    "inflation": lambda c: inflation(c["amount"], c["rate"], c["years"]),
    "homeLoan": lambda c: home_loan(c["price"], c["downPct"], c["annualRate"], c["years"]),
    "goal": lambda c: goal(c["cost"], c["years"], c["inflation"], c["savings"], c["annualRate"]),
}

if __name__ == "__main__":
    out = {"generatedBy": "tests/reference_calcs.py (Python Decimal, 50 digits)", "cases": {}}
    for kind, cases in CASES.items():
        out["cases"][kind] = [{"name": n, "input": c, "expected": FUNCS[kind](c)} for n, c in cases]
    (HERE / "reference-values.json").write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    print("Wrote", sum(len(v) for v in CASES.values()), "reference cases to tests/reference-values.json")
