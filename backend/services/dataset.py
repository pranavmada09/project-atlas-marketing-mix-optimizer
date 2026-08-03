from data_loader import load_data

# Load the dataset once when the application starts
_dataset = load_data()


def get_dataset():
    """
    Return the cached dataset.
    """
    return _dataset